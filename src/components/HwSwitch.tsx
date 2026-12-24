interface HwSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function HwSwitch({ checked, onChange, ariaLabel, disabled }: HwSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded border transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed ${
        checked
          ? 'bg-[var(--accent)] border-[var(--accent-hover)]'
          : 'bg-[var(--surface-recessed)] border-[var(--border-strong)]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-[2px] bg-[#FAF9F7] shadow-xs transition-transform duration-150 ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}
