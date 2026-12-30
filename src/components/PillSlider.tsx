import React, { useRef } from 'react';

interface PillSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  accentColor: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export const PillSlider: React.FC<PillSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 0.5,
  unit = '',
  accentColor,
  icon,
  disabled = false,
  onChange
}) => {
  const trackRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    if (disabled || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const raw = min + ratio * (max - min);
    const snapped = Math.round(raw / step) * step;
    const clamped = Math.max(min, Math.min(max, Number(snapped.toFixed(1))));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className="pill-slider"
      style={{ opacity: disabled ? 0.5 : 1 }}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (disabled || e.buttons !== 1) return;
        updateFromClientX(e.clientX);
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          onChange(Math.min(max, Number((value + step).toFixed(1))));
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          onChange(Math.max(min, Number((value - step).toFixed(1))));
        }
      }}
    >
      <div
        className="pill-slider-fill"
        style={{
          width: `${Math.max(8, percent)}%`,
          background: accentColor
        }}
      />
      <div className="pill-slider-content">
        <span className="pill-slider-label">
          {icon}
          <span>{label}</span>
        </span>
        <span className="pill-slider-value">
          {step < 1 ? value.toFixed(1) : Math.round(value)}
          {unit}
        </span>
      </div>
    </div>
  );
};
