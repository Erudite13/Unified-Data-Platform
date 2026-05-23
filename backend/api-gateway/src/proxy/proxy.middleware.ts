import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { JwtService } from '@nestjs/jwt';
import { buildRegistry, ServiceDef } from './service-registry';
import { log } from '@udp/sdk';

@Injectable()
export class ProxyMiddleware implements NestMiddleware {
  private readonly registry: ServiceDef[];
  private readonly proxies = new Map<string, ReturnType<typeof createProxyMiddleware>>();

  constructor(private readonly jwt: JwtService) {
    this.registry = buildRegistry();
    for (const svc of this.registry) {
      this.proxies.set(
        svc.pathPrefix,
        createProxyMiddleware({
          target: svc.upstream,
          changeOrigin: true,
          on: {
            error: (err, req, res) => {
              log('api-gateway', 'error', 'proxy_error', { upstream: svc.upstream, error: String(err) });
              if (!res.headersSent) {
                (res as Response).status(502).json({ error: 'Bad Gateway', upstream: svc.name });
              }
            },
          },
        }),
      );
    }
  }

  use(req: Request, res: Response, next: NextFunction) {
    const svc = this.registry.find((s) => req.path.startsWith(s.pathPrefix));
    if (!svc) return next();

    if (!svc.public) {
      const auth = req.headers['authorization'];
      if (!auth?.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing authorization header' });
        return;
      }
      try {
        const token = auth.slice(7);
        const payload = this.jwt.verify(token) as any;
        req.headers['x-org-id'] = payload.orgId;
        req.headers['x-user-id'] = payload.sub;
        req.headers['x-user-role'] = payload.role;
      } catch {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
      }
    }

    const proxy = this.proxies.get(svc.pathPrefix);
    if (proxy) {
      proxy(req, res, next);
    } else {
      next();
    }
  }
}
