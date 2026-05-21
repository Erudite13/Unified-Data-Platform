import React from "react";
import { Chip, Stack, Typography } from "@mui/material";
export function PageHeader({ title, subtitle, chips = [] }: { title: string; subtitle?: string; chips?: string[] }) { return <Stack spacing={1} sx={{ mb: 2 }}><Typography variant="h4">{title}</Typography>{subtitle && <Typography color="text.secondary">{subtitle}</Typography>}<Stack direction="row" gap={1}>{chips.map((chip) => <Chip key={chip} label={chip} size="small" />)}</Stack></Stack>; }
