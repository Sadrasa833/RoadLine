import {
  BatteryCharging,
  Bike,
  Cog,
  Construction,
  Container,
  Disc,
  Forklift,
  Fuel,
  KeyRound,
  Layers,
  Package,
  ShipWheel,
  Tractor,
  Truck,
  type LucideIcon,
} from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  fuel: Fuel,
  disc: Disc,
  "battery-charging": BatteryCharging,
  "key-round": KeyRound,
  truck: Truck,
  "ship-wheel": ShipWheel,
  container: Container,
  bike: Bike,
  forklift: Forklift,
  construction: Construction,
  tractor: Tractor,
  cog: Cog,
  layers: Layers,
  package: Package,
};

export function ServiceIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = iconMap[name] || Truck;
  return <Icon className={className} aria-hidden="true" />;
}
