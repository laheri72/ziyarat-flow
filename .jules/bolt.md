## 2024-05-18 - Optimized Filtering logic

**Learning:** Extracted multiple redundant list filterings into a single `useMemo` call.
**Action:** Move repetitive filtering operations on arrays into `useMemo` blocks so they only recalculate when dependencies change.

## 2023-11-20 - React List Performance Pattern
**Learning:** In a highly dynamic list application rendering complex interactive items, failing to pair `React.memo` on list components with a stable `useCallback` function reference from the parent forces full VDOM diffing for the entire list upon a single item's update. Specifically, creating arrow functions inside a map (e.g., `onToggle={(id) => handleToggle(id, tag)}`) defeats `React.memo` entirely since the function reference changes on every render.
**Action:** When mapping over large datasets in React, strictly provide stable `useCallback` references directly to child components wrapped in `React.memo` to eliminate O(n) re-render penalties across untouched components. Ensure parent components don't re-create callbacks continuously.

## 2024-05-14 - Fix O(N^2) `.filter().length` in `.sort()` comparator
**Learning:** Calling array iteration methods like `.filter().length` inside a `.sort()` comparator creates an O(N^2) bottleneck, which causes significant UI lag when rendering or filtering long lists. Furthermore, executing this logic directly inside the render cycle forces it to redundantly calculate on every keystroke (e.g., search queries).
**Action:** When grouping and sorting large datasets, precompute stats like `pending`, `completed`, and `total` lengths into a lookup dictionary using `.reduce()` or a standard loop *before* sorting. Export this stats dictionary alongside the grouped list to prevent redundant length recalculations in the UI render map as well. Always memoize intermediate filtered arrays using `useMemo` to skip work entirely if dependencies haven't changed.

## 2024-05-19 - Avoid redundant O(N) finds in render
**Learning:** Calling `.find()` inside a JSX template on arrays (especially if done multiple times for the same condition) creates unnecessary O(N) operations during every re-render.
**Action:** Extract the `.find()` result to a local variable using an IIFE (Immediately Invoked Function Expression) or useMemo inside the render cycle to calculate it once, reducing time complexity.
