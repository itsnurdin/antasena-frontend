import type { BufferGeometry } from "three";

/**
 * The same result as three's own `computeVertexNormals` for an indexed mesh, without an object for
 * every corner. His skin is rebuilt for every drawing, and this was a third of the work.
 */
export function computeNormals(geometry: BufferGeometry) {
	const index = geometry.index?.array;
	const position = geometry.getAttribute("position").array;
	const attribute = geometry.getAttribute("normal");
	if (!index || !attribute) {
		// The first time, three makes the attribute.
		Object.getPrototypeOf(geometry).computeVertexNormals.call(geometry);
		return;
	}
	const normal = attribute.array;
	normal.fill(0);
	for (let i = 0; i < index.length; i += 3) {
		const a = index[i] * 3;
		const b = index[i + 1] * 3;
		const c = index[i + 2] * 3;
		const bx = position[b];
		const by = position[b + 1];
		const bz = position[b + 2];
		const x1 = position[c] - bx;
		const y1 = position[c + 1] - by;
		const z1 = position[c + 2] - bz;
		const x2 = position[a] - bx;
		const y2 = position[a + 1] - by;
		const z2 = position[a + 2] - bz;
		const nx = y1 * z2 - z1 * y2;
		const ny = z1 * x2 - x1 * z2;
		const nz = x1 * y2 - y1 * x2;
		normal[a] += nx;
		normal[a + 1] += ny;
		normal[a + 2] += nz;
		normal[b] += nx;
		normal[b + 1] += ny;
		normal[b + 2] += nz;
		normal[c] += nx;
		normal[c + 1] += ny;
		normal[c + 2] += nz;
	}
	for (let i = 0; i < normal.length; i += 3) {
		const x = normal[i];
		const y = normal[i + 1];
		const z = normal[i + 2];
		const length = Math.sqrt(x * x + y * y + z * z) || 1;
		normal[i] /= length;
		normal[i + 1] /= length;
		normal[i + 2] /= length;
	}
	attribute.needsUpdate = true;
}
