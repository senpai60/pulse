import { useEffect, useRef, useState } from "react";

interface DeviceDropdownProps {
  tag: "IN" | "OUT";
  ariaLabel: string;
  devices: MediaDeviceInfo[];
  selectedId: string;
  fallbackLabel: string;
  fallbackItemPrefix: string;
  onSelect: (deviceId: string) => void;
}

export const DeviceDropdown = ({
  tag,
  ariaLabel,
  devices,
  selectedId,
  fallbackLabel,
  fallbackItemPrefix,
  onSelect,
}: DeviceDropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const options =
    devices.length > 0
      ? devices.map((device, index) => ({
          id: device.deviceId || `${tag.toLowerCase()}-${index}`,
          label: device.label || `${fallbackItemPrefix} ${index + 1}`,
        }))
      : [{ id: "default", label: fallbackLabel }];

  const selectedOption =
    options.find((option) => option.id === selectedId) ?? options[0];

  return (
    <div
      className={isOpen ? "device-dropdown device-dropdown--open" : "device-dropdown"}
      ref={containerRef}
    >
      <button
        type="button"
        className="device-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="device-tag">{tag}</span>
        <span className="device-value" title={selectedOption.label}>
          {selectedOption.label}
        </span>
        <svg
          className="device-chevron"
          width="11"
          height="11"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 6L8 10L12 6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="device-menu" role="listbox" aria-label={ariaLabel}>
          <div className="device-menu-header">
            {tag === "IN" ? "Input Device" : "Output Device"}
          </div>
          <div className="device-menu-list">
            {options.map((option) => {
              const isSelected = option.id === selectedOption.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={
                    isSelected
                      ? "device-option device-option--selected"
                      : "device-option"
                  }
                  onClick={() => {
                    onSelect(option.id);
                    setIsOpen(false);
                  }}
                >
                  <span className="device-option-label" title={option.label}>
                    {option.label}
                  </span>
                  {isSelected && (
                    <span className="device-option-dot" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
