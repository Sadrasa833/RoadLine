import {
  Anchor,
  Bike,
  CarFront,
  Caravan,
  Construction,
  Container,
  Forklift,
  Truck,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  "car-front": CarFront,
  truck: Truck,
  wrench: Wrench,
  "triangle-alert": TriangleAlert,
  anchor: Anchor,
  bike: Bike,
  caravan: Caravan,
  forklift: Forklift,
  construction: Construction,
  container: Container,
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
