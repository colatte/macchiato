import { vi } from "vitest";

// O happy-dom não tem popover, que todo navegador atendido tem.
Object.assign(HTMLElement.prototype, { showPopover: vi.fn(), hidePopover: vi.fn() });
