# API reference

Blood Proptest 0.1.0 uses the `proptest` namespace. Constructors that validate bounds and the two runners use Blood's `fails { Error }` convention. Add `?` to propagate configuration errors. A counterexample appears in the returned report.

## Strategies

All lower and upper bounds are inclusive. A strategy produces one value of the type shown for each sampled index.

| Constructor                                 | Value     | Selection and shrink target                                                                          |
| ------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| `integers(low: i64, high: i64)?`            | `i64`     | Any signed integer in range. Shrinks toward the legal value closest to zero.                         |
| `unsigned(low: u64, high: u64)?`            | `u64`     | Any unsigned integer in range. Shrinks toward `low`.                                                 |
| `choices(values: [T])?`                     | `T`       | Selects an entry by index. Tries earlier entries first when shrinking. Duplicate entries add weight. |
| `bytes(low: u64, high: u64)?`               | `Vec<u8>` | Selects a length in bytes. Elements span 0 through 255 and shrink toward zero.                       |
| `text(alphabet: str, low: u64, high: u64)?` | `str`     | Selects a length in Unicode scalars. Repeated scalars add weight. Tries earlier scalars in order.   |

Repeated entries still affect sampling. For choices and text, each run of adjacent duplicates gets one shrink trial per pass.

Signed and unsigned strategies support their full respective integer ranges. `choices` copies the supplied entries. The element type must implement `std.Clone`, `std.Eq`, and `std.Storable`. For example, `proptest.choices(["GET", "PUT", "DELETE"])?` tries `"GET"` first when reducing a failure.

## Composition and sizes

- `s.sequence(low: u64, high: u64)?` generates a `Vec<T>`. It tries removing chunks, including an unaligned final chunk, while respecting `low`, then shrinks the remaining elements.
- `s.pair(other)?` generates a tuple `(T, U)`. It draws the left value first and shrinks it before the right value.

Both methods leave their inputs reusable. The sources must implement `std.Clone`. Their output values must implement `std.Clone` and `std.Storable`.

`s.max_size()` returns the node count charged to this strategy. The built-in constructors limit each generated structure to 65,536 nodes. A scalar, a choice, or a custom source counts as one. A pair adds one to the sum of its children's counts. A sequence adds one to its maximum length times the element count. Bytes and text each count as one plus the maximum length.

A byte vector can therefore hold up to 65,535 bytes. Nested sequences share the same limit. This bound counts the shape of the generated input. It doesn't bound the size of an individual choice, the alphabet, custom source allocations, or the work done by your property.

## Sampled runs

`s.check(config, property)?` calls `property` with each generated value and returns a `Report<T>`. Use `s.check(.{})` with a trailing closure for the defaults. Named fields such as `s.check(seed: 42, cases: 64)` set individual fields of `Config`.

| Field         | Type  | Default | Behavior                                                                                           |
| ------------- | ----- | ------- | -------------------------------------------------------------------------------------------------- |
| `seed`        | `u64` | `0`     | Selects the sequence of samples.                                                                   |
| `cases`       | `u64` | `100`   | Number of passing inputs required. Must be positive.                                               |
| `max_rejects` | `u64` | `256`   | Number of rejections allowed. The next rejection stops the run. Zero stops on the first rejection. |
| `max_shrinks` | `u64` | `256`   | Maximum additional property calls after the first failure. Zero keeps the original input.          |

`s.replay(seed: u64, index: u64)` returns a value directly. Each sample uses its own generator seeded from `std.rand.splitmix_word(seed, index)`. Earlier draws, rejections, and shrink attempts need no replay. Indexes start at zero. Use the same strategy, library revision, and toolchain to reproduce a case.

Use `s.check_from(start, config, property)?` to begin at a specific sample index. The pass and rejection counts start at zero for this run, while a failure retains the absolute replay index. The entire possible sample window must fit in the index space.

## Finite products

`Product.new(first_min, first_max, second_min, second_max)?` accepts four inclusive `u64` bounds and creates a lazy rectangular grid. A `Pair` has `first: u64` and `second: u64`. The second coordinate changes fastest.

| Method                              | Result                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `grid.count()`                      | Number of pairs as a `u64`.                                                                                  |
| `grid.at(index)?`                   | Pair at a zero-based `u64` index.                                                                            |
| `grid.index(pair)?`                 | Zero-based position of a pair in this grid.                                                                  |
| `grid.exhaustive(limit, property)?` | Tests up to `limit` pairs in order. Stops at the first failure. A complete pass requires every pair to pass. |
| `grid.check(config, property)?`     | Samples pairs with replacement and shrinks each coordinate toward its lower bound.                           |
| `grid.replay(seed, index)`          | Original sampled pair for a seed and sample index.                                                           |

Use `grid.exhaustive_from(start, limit, property)?` to inspect a contiguous window. The starting index must belong to the grid. The window stops at the last pair even for a very large limit. A nonzero start always leaves coverage incomplete unless a failure stops the run. Failure indices refer to the whole grid. The first failure in a window may have earlier failures outside it.

`grid.replay_failure(report)?` returns the original failing pair from the same grid using the report’s indexing mode, or `.None` when no failure was recorded.

The grid supports constant-time indexing and uses constant storage. An exhaustive run makes at most `min(limit, grid.count())` property calls. For a walk from zero, its first failure already has the lowest failing index, so `minimal` equals `original`. The [grid example](guide.md#check-every-pair) shows how to distinguish the two indexing modes.

## Verdicts and reports

A property receives a borrowed value and returns a `Verdict`. Use `.Pass` for a successful case, `.Reject` for an inapplicable case, and `.Fail(reason)` for a failure with a stable `str` label. Only the original label qualifies during shrinking. Handle fallible application calls inside the callback. A trap or a failed Blood assertion stops the test outside this reporting mechanism.

`Report<T>.assert_passed()` fails a Blood test and includes the report in its diagnostic unless `status` is `.Passed`. It requires `T: std.Show` and the test assertion service. For inputs that contain private data, inspect `status` and log only the fields you want to expose.

| Field              | Type                 | Meaning                                                                                                                      |
| ------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `mode`             | `Mode`               | `.Sampled` for `check`, or `.Exhaustive` for a grid walk. Use this to choose the replay method.                              |
| `status`           | `Status`             | `.Passed`, `.Failed`, `.TooManyRejects` for a stopped sample run, or `.Incomplete` for a partial or filtered exhaustive run. |
| `seed`             | `u64`                | Configured seed. Exhaustive runs store zero and use `grid.at` for replay.                                                    |
| `passed`           | `u64`                | Cases that passed before the run stopped.                                                                                    |
| `rejected`         | `u64`                | Rejections before shrinking, including the rejection that exceeded the limit.                                                |
| `attempts`         | `u64`                | Additional property calls while shrinking.                                                                                   |
| `shrinks`          | `u64`                | Smaller inputs accepted with the original failure label.                                                                     |
| `shrink_limit_hit` | `bool`               | A sampled failure used its entire shrink budget, including a zero budget.                                                    |
| `failure`          | `Option<Failure<T>>` | `.Some` only for `.Failed`.                                                                                                  |

`Failure<T>` stores `index: u64`, `reason: str`, `original: T`, and `minimal: T`. The index includes rejected draws. Shrinking preserves the reason and can stop at a local minimum. It doesn't guarantee the globally smallest input.

Use `report.summary()` for logs that should omit the failure label and both input values. It includes the seed, mode, counts and any failing index, so someone with the same strategy can reproduce the input.

## Errors

| Error            | Cause                                                          |
| ---------------- | -------------------------------------------------------------- |
| `.EmptyRange`    | A lower bound exceeds its upper bound. Equal bounds are valid. |
| `.EmptyAlphabet` | The text alphabet is empty, even for a zero-length string.     |
| `.EmptyChoices`  | The list of candidate values is empty.                         |
| `.TooLong`       | A sequence or pair would exceed the generated structure limit. |
| `.TooManyPairs`  | The grid's cardinality exceeds the largest `u64`.              |
| `.OutOfBounds`   | An index or coordinate falls outside the grid.                 |
| `.ZeroCases`     | `cases` or the exhaustive limit is zero.                       |
| `.TooManyCases`  | The count or last possible sample index would overflow a `u64`.                  |

## Custom sources

Implement `proptest.Source<T>` and pass an owned source to `proptest.strategy<S, T>`. The runner clones the first failure, so `T` must implement `std.Clone` for `check`. A custom source controls its own allocations and termination.

- `draw` receives the seeded `std.rand.Rng`. Use only that generator for reproducible draws.
- `shrink` receives the current failing value, a mutable `Budget`, and a visitor. Check `budget.available()` before expensive work. Use `budget.remaining()` to size a batch of candidates. Use `budget.accepts(candidate, visit)` for each trial. It counts one attempt and returns true only when the candidate reproduces the label.
- Return the last accepted value or an unchanged copy. The runner may call `shrink` again after an accepted change. Use strictly smaller candidates to make progress.

See the [boolean source and composition test](../../src/runner_tests.blood) for the method signatures and a working implementation.
