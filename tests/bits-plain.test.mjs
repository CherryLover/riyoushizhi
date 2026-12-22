// 4,972,879 steps back to 723 BC must end on exactly the Moon written in book.js, to the last bit.
import test from "node:test"; import assert from "node:assert/strict"; import { engine } from "../tools/run.mjs"; import { FACTS } from "../web/book.js";
test("the plain build", async () => { const g = await engine({ file: "engine-scalar.wasm" }); for (let left = FACTS.steps; left > 0; left -= 20000) g.E.advance(Math.min(left, 20000)); assert.deepEqual([...g.x.slice(30, 33)], FACTS.moon); });
