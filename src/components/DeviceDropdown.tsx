import { useEffect, useRef, useState } from "react";
import { ChevronDown, Mic, Volume2 } from "lucide-react";

const METER_SEGMENTS = 14;

interface DeviceDropdownProps {
  tag: "IN" | "OUT";
  ariaLabel: string;
  devices: MediaDeviceInfo[];
  selectedId: string;
  fallbackLabel: string;
  fallbackItemPrefix: string;
  level: number;
  onSelect: (deviceId: string) => void;
}

export const DeviceDropdown = ({
  tag,
  ariaLabel,
  devices,
  selectedId,
  fallbackLabel,
  fallbackItemPrefix,
  level,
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

  const activeSegments = Math.round(
    (Math.max(0, Math.min(100, level)) / 100) * METER_SEGMENTS,
  );

  return (
    <div
      className={isOpen ? "device-dropdown device-dropdown--open" : "device-dropdown"}
      ref={containerRef}
    >
      <div className="device-meter" aria-hidden="true">
        {Array.from({ length: METER_SEGMENTS }, (_, idx) => {
          const isLit = idx < activeSegments;
          const isPeak = isLit && idx >= METER_SEGMENTS - 2;
          return (
            <span
              key={idx}
              className={
                isPeak
                  ? "device-meter-seg device-meter-seg--peak"
                  : isLit
                    ? "device-meter-seg device-meter-seg--on"
                    : "device-meter-seg"
              }
            />
          );
        })}
      </div>

      <button
        type="button"
        className="device-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="device-icon" aria-hidden="true">
          {tag === "IN" ? (
            <Mic size={13} strokeWidth={2} />
          ) : (
            <Volume2 size={13} strokeWidth={2} />
          )}
        </span>
        <span className="device-value" title={selectedOption.label}>
          {selectedOption.label}
        </span>
        <ChevronDown
          className="device-chevron"
          size={12}
          strokeWidth={2}
          aria-hidden="true"
        />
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
