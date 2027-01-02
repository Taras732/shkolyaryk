import { fiveOf } from '../shared/preschool';

/** Зірки плоту: скільки речей, що плавають, уже на плоту з потрібних. */
export const raftStars = (onRaft: number, need: number): number => fiveOf(onRaft, need);
