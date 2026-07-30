'use client';
import { Heart, RotateCcw, Pencil, Volume2, VolumeX, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { speechSupported } from '@/lib/speech';
import { plainText } from '@/lib/rp-markup';

/**
 * The controls that hang off a message bubble. They stay hidden until the bubble is
 * hovered, so a long thread reads as prose rather than as rows of buttons — except for a
 * like that is already set, which has to stay visible to show its state.
 */
export function MessageActions({
  role,
  content,
  liked,
  speaking,
  busy,
  disabled,
  onLike,
  onRegenerate,
  onEdit,
  onSpeak,
}: {
  role: 'USER' | 'ASSISTANT' | string;
  content: string;
  liked?: boolean;
  speaking?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onLike?: () => void;
  onRegenerate?: () => void;
  onEdit?: () => void;
  onSpeak?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const isReply = role !== 'USER';

  async function copy() {
    try {
      await navigator.clipboard.writeText(plainText(content));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be refused; saying nothing is better than a scary error.
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {isReply && onLike && (
        <Action
          label={liked ? 'เลิกถูกใจข้อความนี้' : 'ถูกใจข้อความนี้'}
          onClick={onLike}
          // A set like must not fade out with the rest, or its state is invisible.
          alwaysVisible={liked}
          className={liked ? 'text-pink-400' : ''}
        >
          <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
        </Action>
      )}

      <Action label={copied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความ'} onClick={copy} alwaysVisible={copied}>
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      </Action>

      {isReply && onSpeak && speechSupported() && (
        <Action
          label={speaking ? 'หยุดอ่าน' : 'อ่านออกเสียง'}
          onClick={onSpeak}
          alwaysVisible={speaking}
          className={speaking ? 'text-[#F2572B]' : ''}
        >
          {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </Action>
      )}

      {isReply && onRegenerate && (
        <Action label="ขอคำตอบใหม่" onClick={onRegenerate} disabled={disabled || busy}>
          <RotateCcw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
        </Action>
      )}

      {!isReply && onEdit && (
        <Action label="แก้ไขข้อความ" onClick={onEdit} disabled={disabled || busy}>
          <Pencil className="h-3.5 w-3.5" />
        </Action>
      )}
    </div>
  );
}

function Action({
  label,
  onClick,
  children,
  disabled,
  alwaysVisible,
  className = '',
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  alwaysVisible?: boolean;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-full p-1.5 text-zinc-600 transition-all hover:text-zinc-200 disabled:opacity-30 ${
        alwaysVisible ? 'opacity-100' : 'opacity-0 group-hover/msg:opacity-100 focus-visible:opacity-100'
      } ${className}`}
    >
      {children}
    </button>
  );
}
