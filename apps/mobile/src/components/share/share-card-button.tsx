// A button that opens the card for whatever is on screen.

import { useState } from 'react';
import { Button, type ButtonProps } from '@/components/button';
import type { CardContent } from '@/share/cards';
import { CardPreview } from './card-preview';

export function ShareCardButton({
  content,
  ...button
}: { content: CardContent } & Omit<ButtonProps, 'onPress'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...button} onPress={() => setOpen(true)} />
      <CardPreview content={open ? content : null} onClose={() => setOpen(false)} />
    </>
  );
}
