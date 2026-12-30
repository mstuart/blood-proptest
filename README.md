# blood-proptest

[![Blood checks](https://github.com/mstuart/blood-proptest/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/mstuart/blood-proptest/actions/workflows/check.yml)

Generate inputs for Blood tests, shrink a counterexample while preserving the failure reason, and replay the original case by index. For two finite integer ranges, you can also visit every pair without allocating the grid.

[Get started](docs/pages/start.md) · [Testing guide](docs/pages/guide.md) · [API reference](docs/pages/api.md) · [Examples](examples/)

```blood
namespace examples

test "find the first value that overflows one byte" {
    let numbers = proptest.integers(0, 1000)?
    let report = numbers.check(seed: 42, cases: 64) { n =>
        if n >= 256 { .Fail("overflow") } else { .Pass }
    }?
    let assert .Some(failure) = report.failure
    assert failure.minimal == 256
    assert numbers.replay(report.seed, failure.index) == failure.original
}
```

Seed `42` produces a failure at index `1`. The runner reduces `392` to `256`, the first nonnegative integer that exceeds one byte. The test passes because it checks the counterexample. For a property that should always hold, use [`report.assert_passed()`](examples/bytes_tests.blood) to fail the test and print the report.

## Install for tests

Use [Blood 0.0.27](https://github.com/anomalyco/blood/releases/tag/v0.0.27), Git, and a supported native compiler. The package has no external dependencies and requests no host capabilities. From the root of your Blood package, add it to `test_deps`.

```sh
blood pkg add https://github.com/mstuart/blood-proptest.git --name=proptest --test --rev=36e1f1ea202a11801ee62a6f4e0fd931a0b0c1c9
```

Save the [test above](examples/shrink_tests.blood) in your source directory as `shrink_tests.blood`. Replace `namespace examples` with your package's namespace. Commit `package.blood` and `package.lock` together.

```sh
blood check --frozen
blood test --engine native --frozen
```

## Choose the input domain

| Task | Start with |
| --- | --- |
| Check a numeric boundary | [Signed or unsigned integer ranges](docs/pages/api.md#strategies) |
| Round-trip a binary payload | [Byte vectors](examples/bytes_tests.blood) |
| Exercise valid UTF-8 with a custom alphabet | [Text](examples/text_tests.blood) |
| Vary a sequence and its batch size together | [Pairs and sequences](examples/pairs_tests.blood) |
| Visit every cut position and read limit | [Finite products](examples/grid_tests.blood) |
| Generate a domain-specific type | [Custom sources](docs/pages/api.md#custom-sources) |

Sampled runs stop at the first failure. The runner tries smaller inputs until no further change succeeds or it spends the [shrink budget](docs/pages/api.md#sampled-runs). A reduced example can be a local minimum. Keep failure labels stable and return `.Reject` for inputs outside the property's scope.

For a finite product, `grid.exhaustive(grid.count())` with a property checks pairs in order. A partial or filtered run can't report an exhaustive pass. Use `grid.at(index)?` for direct access and `grid.replay(seed, index)` for a seeded sample. See [replay a failure](docs/pages/guide.md#replay-a-failure).

## Run the examples

The [example project](examples/package.blood) uses the pinned Git dependency. The initial fetch needs GitHub access.

```sh
cd examples
blood pkg lock
blood check --frozen
blood test --engine native --frozen
```

Expect `passed=5` and `failed=0`.

## Verify local changes

From the repository root, check the library, then test the working source from a separate consumer package.

```sh
blood check --frozen --offline
blood lint
blood test --engine native --frozen --offline
blood test --engine vm --frozen --offline
bash scripts/check-examples.sh
```

The script creates a temporary Git repository and a fresh package cache. It tests all five examples with both engines.

## Build the documentation

Use Node.js 24, npm and Info-ZIP. From the repository root, run the following commands.

```sh
cd docs
npm ci --ignore-scripts
npm run check
npx playwright install chromium
npm test
npm start
```

Open [the local site](http://127.0.0.1:4192). To use an existing Chromium installation, set `CHROMIUM_PATH` to its executable and skip the browser installation.

## License

[MIT](LICENSE) © 2026 mstuart.
