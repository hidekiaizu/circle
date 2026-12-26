import { EveryoneIcon, LocateIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";

/** Moves the map without having to pinch, scroll, or drag it. */
export default function MapControls({ onZoom, onEveryone, onMe }: {
  onZoom: (factor: number) => void;
  onEveryone: () => void;
  onMe: () => void;
}) {
  const controls = [
    { label: "Zoom in", icon: <PlusIcon />, onClick: () => onZoom(1.6) },
    { label: "Zoom out", icon: <MinusIcon />, onClick: () => onZoom(1 / 1.6) },
    { label: "Show everyone", icon: <EveryoneIcon />, onClick: onEveryone },
    { label: "Find me", icon: <LocateIcon />, onClick: onMe },
  ];
  return (
    <div className="floating pointer-events-auto flex w-fit flex-col rounded-full">
      {controls.map(({ label, icon, onClick }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label}
          onClick={onClick}
          className="inline-flex size-11 items-center justify-center text-muted transition-colors first:rounded-t-full last:rounded-b-full hover:bg-sunken hover:text-ink pointer-fine:size-10"
        >
          {icon}
        </button>
      ))}
    </div>
  );
}
