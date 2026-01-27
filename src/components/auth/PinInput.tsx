/**
 * PIN 입력 컴포넌트
 * 4자리 숫자를 개별 박스로 입력
 */

'use client';

import { useRef, useState, useEffect, KeyboardEvent, ChangeEvent } from 'react';
import { cn } from '@/lib/utils';

interface PinInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete: (pin: string) => void;
  error?: boolean;
  disabled?: boolean;
  className?: string;
}

export function PinInput({
  value,
  onChange,
  onComplete,
  error = false,
  disabled = false,
  className,
}: PinInputProps) {
  const [focusedIndex, setFocusedIndex] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // value를 4자리 배열로 변환
  const digits = value.padEnd(4, ' ').split('').slice(0, 4);

  // 첫 번째 입력 박스 자동 포커스
  useEffect(() => {
    if (!disabled && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [disabled]);

  // 값 변경 시 완성 여부 체크
  useEffect(() => {
    if (value.length === 4 && /^\d{4}$/.test(value)) {
      onComplete(value);
    }
  }, [value, onComplete]);

  /**
   * 입력 핸들러
   */
  const handleChange = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const digit = e.target.value;

    // 숫자만 허용
    if (digit && !/^\d$/.test(digit)) {
      return;
    }

    // 새 값 생성
    const newDigits = [...digits];
    newDigits[index] = digit || ' ';
    const newValue = newDigits.join('').trim();

    onChange(newValue);

    // 다음 박스로 자동 이동
    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
      setFocusedIndex(index + 1);
    }
  };

  /**
   * 키보드 핸들러
   */
  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    // Backspace: 현재 값 삭제 후 이전 박스로 이동
    if (e.key === 'Backspace') {
      e.preventDefault();

      const newDigits = [...digits];
      newDigits[index] = ' ';
      const newValue = newDigits.join('').trim();

      onChange(newValue);

      // 이전 박스로 이동
      if (index > 0) {
        inputRefs.current[index - 1]?.focus();
        setFocusedIndex(index - 1);
      }
    }

    // 왼쪽/오른쪽 화살표 키 처리
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
      setFocusedIndex(index - 1);
    }

    if (e.key === 'ArrowRight' && index < 3) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
      setFocusedIndex(index + 1);
    }
  };

  /**
   * 포커스 핸들러
   */
  const handleFocus = (index: number) => {
    setFocusedIndex(index);
    // 포커스 시 전체 선택 (덮어쓰기 쉽게)
    inputRefs.current[index]?.select();
  };

  /**
   * 붙여넣기 핸들러
   */
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text');

    // 4자리 숫자만 허용
    if (/^\d{4}$/.test(pastedData)) {
      onChange(pastedData);
      // 마지막 박스로 포커스 이동
      inputRefs.current[3]?.focus();
    }
  };

  return (
    <div className={cn('flex gap-3', className)}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          value={digit === ' ' ? '' : digit}
          onChange={(e) => handleChange(index, e)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onFocus={() => handleFocus(index)}
          onPaste={handlePaste}
          disabled={disabled}
          className={cn(
            // 기본 스타일
            'w-14 h-14 text-center text-2xl font-semibold rounded-lg border-2 transition-all',
            'bg-white/70 backdrop-blur-sm outline-none',
            // 포커스 상태
            focusedIndex === index && !error && 'border-brand-primary ring-4 ring-brand-primary/20',
            // 일반 상태
            focusedIndex !== index && !error && 'border-[#E2E8F0]',
            // 에러 상태
            error && 'border-[#FF5252] bg-[#FFEBEE]',
            // 비활성 상태
            disabled && 'opacity-50 cursor-not-allowed',
            // 호버 (에러 없을 때만)
            !error && !disabled && 'hover:border-[#CBD5E1]',
            // 텍스트 색상
            'text-[#0F172A]'
          )}
          aria-label={`PIN digit ${index + 1}`}
        />
      ))}
    </div>
  );
}
