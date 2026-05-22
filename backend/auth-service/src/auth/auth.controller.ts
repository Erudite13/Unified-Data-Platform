import { Controller, Post, Get, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ok, fail } from '@udp/sdk';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly svc: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    try {
      return ok(await this.svc.register(dto));
    } catch (err: any) {
      return fail(err.response?.statusCode === 409 ? 'CONFLICT' : 'REGISTER_ERROR', err.message);
    }
  }

  @Post('login')
  async login(@Body() dto: LoginDto) {
    try {
      return ok(await this.svc.login(dto));
    } catch (err: any) {
      return fail('AUTH_ERROR', err.message);
    }
  }

  @Post('refresh')
  async refresh(@Body() body: { refreshToken: string }) {
    try {
      return ok(await this.svc.refresh(body.refreshToken));
    } catch (err: any) {
      return fail('REFRESH_ERROR', err.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('me')
  async me(@Req() req: any) {
    return ok(await this.svc.me(req.user.sub));
  }
}
