import { MonitorIcon, SmartphoneIcon, TabletIcon } from "lucide-react";

import type { Device } from "@repo/widget/types";
import { deviceOf } from "@repo/widget/ui/device.ts";

const ICONS = { phone: SmartphoneIcon, tablet: TabletIcon, computer: MonitorIcon };

export function DeviceIcon({ device, className }: { device: Device; className?: string }) {
	const { kind, label } = deviceOf(device);
	const Icon = ICONS[kind];
	return <Icon aria-label={label} className={className} />;
}
