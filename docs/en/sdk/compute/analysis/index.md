# Statistics, matrices and spectra

Start each calculation with input whose answer you can check on paper. Save each block below in its own file and run it with `teyra test`.

## How long does a typical request take?

One of four requests took 100 ms. The others finished in 10 ms or less. [mean](/en/sdk/api/std/math/stats/#item-mean) returns 32 ms and [median](/en/sdk/api/std/math/stats/#item-median) returns 10 ms. The first figure helps estimate total work, the second locates the middle of the sample.

<<< @/../examples/statistics-test.te{te}

For probability 0.75 the zero-based quantile position is `0.75 × (4 − 1) = 2.25`. One quarter of the way from 10 to 100 is 32.5. Pass several probabilities to `quantiles` to sort just once. The inputs must be finite. Sample variance requires at least two observations.

## Solve and verify a system

Find two numbers whose sum is 7 and whose difference is 1. [Matrix.fromRows](/en/sdk/api/std/math/linalg/#item-Matrix.fromRows) takes the dimensions followed by a flat array of row-major coefficients.

<<< @/../examples/matrix-system-test.te{te}

The second assertion substitutes the answer back into the original equations. All intermediates here are exactly representable. For arbitrary measurements, compare the residual `Ax − b` against a suitable tolerance. Try making the rows identical and check that `solve` reports an error.

## Verify a signal transform

A unit impulse has the same magnitude in every frequency bin. For four real samples [rfft](/en/sdk/api/std/math/fft/#item-rfft) stores three complex coefficients. Pass the original sample count to the inverse transform.

<<< @/../examples/spectrum-test.te{te}

For power-of-two complex input, use `fft`. For other lengths, use `fftAny` within `FftLimits`. The `hann`, `hamming` and `blackman` functions generate window coefficients. Multiply these into the original samples element by element before transforming.

[Statistics](/en/sdk/api/std/math/stats/) · [Vectors and matrices](/en/sdk/api/std/math/linalg/) · [Spectrum operations](/en/sdk/api/std/math/fft/)
