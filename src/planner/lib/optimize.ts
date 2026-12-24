// Visiting-order optimisation. Index 0 of the matrix is always the fixed start;
// the result is the order of the remaining indices.

export type CostMatrix = number[][];

export function pathCost(matrix: CostMatrix, order: number[], returnToStart: boolean): number {
  let cost = 0;
  let prev = 0;
  for (const i of order) {
    cost += matrix[prev][i];
    prev = i;
  }
  if (returnToStart && order.length) cost += matrix[prev][0];
  return cost;
}

const EXACT_LIMIT = 12;

export function optimiseOrder(matrix: CostMatrix, returnToStart: boolean): number[] {
  const n = matrix.length;
  if (n <= 2) return n === 2 ? [1] : [];
  if (n - 1 <= EXACT_LIMIT) return heldKarp(matrix, returnToStart);
  return improve(matrix, nearestNeighbour(matrix), returnToStart);
}

function heldKarp(matrix: CostMatrix, returnToStart: boolean): number[] {
  const m = matrix.length - 1;
  const full = (1 << m) - 1;
  const size = 1 << m;
  const dp = new Float64Array(size * m).fill(Infinity);
  const parent = new Int8Array(size * m).fill(-1);

  for (let j = 0; j < m; j++) dp[(1 << j) * m + j] = matrix[0][j + 1];

  for (let mask = 1; mask <= full; mask++) {
    for (let j = 0; j < m; j++) {
      if (!(mask & (1 << j))) continue;
      const cur = dp[mask * m + j];
      if (cur === Infinity) continue;
      for (let k = 0; k < m; k++) {
        if (mask & (1 << k)) continue;
        const next = mask | (1 << k);
        const cost = cur + matrix[j + 1][k + 1];
        if (cost < dp[next * m + k]) {
          dp[next * m + k] = cost;
          parent[next * m + k] = j;
        }
      }
    }
  }

  let best = Infinity;
  let last = 0;
  for (let j = 0; j < m; j++) {
    const cost = dp[full * m + j] + (returnToStart ? matrix[j + 1][0] : 0);
    if (cost < best) {
      best = cost;
      last = j;
    }
  }

  const order: number[] = [];
  let mask = full;
  let j = last;
  while (j !== -1) {
    order.push(j + 1);
    const p = parent[mask * m + j];
    mask ^= 1 << j;
    j = p;
  }
  return order.reverse();
}

function nearestNeighbour(matrix: CostMatrix): number[] {
  const n = matrix.length;
  const visited = new Set<number>([0]);
  const order: number[] = [];
  let cur = 0;
  while (order.length < n - 1) {
    let best = -1;
    for (let i = 1; i < n; i++) {
      if (!visited.has(i) && (best === -1 || matrix[cur][i] < matrix[cur][best])) best = i;
    }
    visited.add(best);
    order.push(best);
    cur = best;
  }
  return order;
}

// 2-opt reversals plus single-stop relocation until no move improves the route.
function improve(matrix: CostMatrix, initial: number[], returnToStart: boolean): number[] {
  let order = initial.slice();
  let best = pathCost(matrix, order, returnToStart);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < order.length - 1; i++) {
      for (let k = i + 1; k < order.length; k++) {
        const candidate = order.slice(0, i).concat(order.slice(i, k + 1).reverse(), order.slice(k + 1));
        const cost = pathCost(matrix, candidate, returnToStart);
        if (cost < best - 1e-9) {
          order = candidate;
          best = cost;
          improved = true;
        }
      }
    }
    for (let i = 0; i < order.length; i++) {
      for (let k = 0; k < order.length; k++) {
        if (i === k) continue;
        const candidate = order.slice();
        const [moved] = candidate.splice(i, 1);
        candidate.splice(k, 0, moved);
        const cost = pathCost(matrix, candidate, returnToStart);
        if (cost < best - 1e-9) {
          order = candidate;
          best = cost;
          improved = true;
        }
      }
    }
  }
  return order;
}
