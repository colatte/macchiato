import { cleanup } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { afterEach } from "vitest";

// O happy-dom avisa o fim até de animação cancelada, e quebra o Motion. Sem `animate`, o Motion usa
// o próprio relógio, que aqui pula direto para o fim.
Reflect.deleteProperty(Element.prototype, "animate");
MotionGlobalConfig.skipAnimations = true;

afterEach(cleanup);
