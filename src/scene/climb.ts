// Reading the walls around the player: what is ahead, how high it is, and whether a leap would land.
import type { RapierRigidBody, useRapier } from '@react-three/rapier';
import { TUNING } from '../data/tuning';
import { SOLID_ONLY } from './physics';

type World = ReturnType<typeof useRapier>['world'];
type Rapier = ReturnType<typeof useRapier>['rapier'];
export interface Wall { x: number; z: number; nx: number; nz: number; top: number }

export class Feeler {
  constructor(private world: World, private rapier: Rapier) {}

  private cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, skip?: RapierRigidBody) {
    return this.world.castRayAndGetNormal(new this.rapier.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), far, true, undefined, SOLID_ONLY, undefined, skip);
  }

  /** Distance to the first solid thing along a line, or `far`. */
  reach(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, skip?: RapierRigidBody): number {
    return this.cast(x, y, z, dx, dy, dz, far, skip)?.timeOfImpact ?? far;
  }

  /** Can a guard's eye at a see b? */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, by - ay, bz - az);
    return d < 0.01 || this.reach(ax, ay, az, (bx - ax) / d, (by - ay) / d, (bz - az) / d, d) >= d - 0.05;
  }

  /** The wall just ahead of someone whose feet are at y, if it can be climbed. */
  wall(x: number, y: number, z: number, dx: number, dz: number, skip: RapierRigidBody, reach: number = TUNING.climb.reach): Wall | null {
    const hit = this.cast(x, y + 0.95, z, dx, 0, dz, reach, skip) ?? this.cast(x, y + 0.35, z, dx, 0, dz, reach, skip);
    if (!hit || Math.abs(hit.normal.y) > 0.4) return null;
    const wx = x + dx * hit.timeOfImpact;
    const wz = z + dz * hit.timeOfImpact;
    const from = y + TUNING.climb.highest + 0.5;
    const [ix, iz] = [wx - hit.normal.x * 0.3, wz - hit.normal.z * 0.3];
    const down = this.cast(ix, from, iz, 0, -1, 0, TUNING.climb.highest + 0.5, skip);
    // Starting inside something means it is taller than anyone can climb.
    if (!down || down.timeOfImpact < 0.05) return null;
    const top = from - down.timeOfImpact;
    // Under a ceiling there is no way up.
    if (this.reach(x, y + 1, z, 0, 1, 0, top - y + 0.5, skip) < top - y + 0.5) return null;
    return { x: wx, z: wz, nx: hit.normal.x, nz: hit.normal.z, top };
  }

  /** At an edge with something to land on beyond the gap? */
  leap(x: number, y: number, z: number, dx: number, dz: number, skip: RapierRigidBody): boolean {
    const drop = (d: number) => this.reach(x + dx * d, y + 0.5, z + dz * d, 0, -1, 0, 3, skip) - 0.5;
    if (drop(0.55) < 1.3) return false;
    for (let d = 1.4; d <= TUNING.leap; d += 0.45) if (drop(d) < 1.25 && this.reach(x, y + 0.6, z, dx, 0, dz, d, skip) >= d - 0.3) return true;
    return false;
  }
}
