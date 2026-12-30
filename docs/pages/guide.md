# Testing guide

Choose the inputs that could break your code. If a test depends on two bounded integer ranges, you can check every pair. For larger domains, sample from a strategy and let the runner shrink the first failure.

## Check every pair

A streaming client might split a response at any of 20 positions and read up to 38 bytes at a time. `Product.new(0, 19, 1, 38)` represents all 760 combinations. It stores the bounds and dimensions, so you can retrieve any pair without allocating a list.

The [grid example](../../examples/grid_tests.blood) marks a read as a failure when it crosses a cut at byte 7. The cut is the first coordinate. The read limit is the second.

```blood
namespace examples

test "replay the first read that crosses a cut" {
    let grid = proptest.Product.new(0, 19, 1, 38)?
    assert grid.count() == 760
    let report = grid.exhaustive(grid.count()) { p =>
        if p.first == 7 && p.second > 7 { .Fail("crossed cut") } else { .Pass }
    }?
    let assert .Some(failure) = report.failure
    assert failure.index == 273
    assert grid.at(failure.index)? == failure.original
    assert grid.index(failure.original)? == failure.index
}
```

The read limit changes fastest. For the first 266 cases, the cut runs from 0 through 6. The next seven read limits fit through the cut at 7. Index `273` is the first failure, with cut `7` and limit `8`. There is no shrink phase for exhaustive runs because each earlier index already ran.

Use `grid.exhaustive(grid.count())` when you need complete coverage. A smaller limit checks a prefix. If the limit leaves pairs untested, or your callback rejects any pair, a run without a failure returns `.Incomplete`. To invoke code that propagates Blood errors with `?`, loop over `0..grid.count()` and fetch each pair with `grid.at(i)?` in your test.

## Build a strategy

A strategy describes how to draw an input and which smaller inputs to try after a failure. Combine strategies with `.pair(other)` and repeat one with `.sequence(low, high)`. The resulting tuple uses fields `.0` and `.1`. Finite products use `.first` and `.second`.

This [batching example](../../examples/pairs_tests.blood) checks that the full batches and leftover items account for the entire input.

```blood
namespace examples

test "a nonempty sequence divides into full batches and a remainder" {
    let items = proptest.integers(-100, 100)?.sequence(0, 16)?
    let sizes = proptest.integers(1, 8)?
    let inputs = items.pair(sizes)?
    let report = inputs.check(seed: 19, cases: 80) { input =>
        let n = input.0.len()
        let size = input.1.to_u64()
        if n == 0 { .Reject }
        else if (n / size) * size + n % size == n { .Pass }
        else { .Fail("lost items") }
    }?
    report.assert_passed()
}
```

Keep the batch size positive in the strategy so an input can never divide by zero. The callback rejects empty lists because the example checks only nonempty batches. If you always want nonempty lists, set the minimum length to 1 and remove that branch.

Rejections use a sample index but don't count toward `cases`. If you hit `.TooManyRejects`, narrow the strategy before raising `max_rejects`. Otherwise the run may spend most of its time on inputs that never reach your code.

## Test Unicode boundaries

Use `text` to generate valid UTF-8 from a chosen alphabet. The length bounds count Unicode scalar values. Use `bytes` for binary input or malformed UTF-8.

```blood
namespace examples

test "find a single multibyte character" {
    let words = proptest.text("abc北", 0, 16)?
    let report = words.check(seed: 3) { word =>
        if word.len() == word.char_count() { .Pass } else { .Fail("multibyte") }
    }?
    let assert .Some(failure) = report.failure
    assert failure.minimal == "北"
}
```

Blood's `len()` counts bytes in a string. In this alphabet only `北` needs multiple bytes. The runner can delete the other characters and preserve the failure. Replacing `北` with `a`, the first letter in the alphabet, makes the property pass, so the runner keeps `北`.

## Preserve the failure you found

Give each failure a stable reason such as `"invalid hex"` or `"different bytes"`. The runner keeps a smaller input only when the callback returns the same reason as the first failure. A different failure, a rejection, or a pass leaves the current counterexample intact. Including a changing value in the reason can prevent shrinking.

For numbers, the runner tries the legal value closest to zero and then bisects toward the failing value. For a sequence, it tries removing chunks before simplifying individual elements. Each successful change may make further reductions possible, so the runner repeats until a pass accepts no changes or it uses the shrink budget.

A threshold such as `n >= 256` has a clear boundary. A property that fails for several disjoint groups of inputs can have several local minima. Treat `failure.minimal` as the smallest example the search retained. A true `report.shrink_limit_hit` means the run used all its attempts. Increase `max_shrinks` if you need to explore further.

## Replay a failure

Use the method that matches the original run.

| Run               | Regenerate the failing input                  |
| ----------------- | --------------------------------------------- |
| `strategy.check`  | `strategy.replay(report.seed, failure.index)` |
| `grid.check`      | `grid.replay(report.seed, failure.index)`     |
| `grid.exhaustive` | `grid.at(failure.index)?`                     |

A sampled index identifies a draw. An exhaustive index identifies a position in the grid. Replay returns the original input without running the callback. Reuse your property function on that input to debug it. Preserve the reduced input as an explicit regression case before changing the strategy.

Keep the callback deterministic and reset any application state between evaluations. A callback can run many times during shrinking. Blood's command-line `--replay` accepts the built-in runner's tokens. The seed and index here belong to the library's [runner API](api.md#sampled-runs).
