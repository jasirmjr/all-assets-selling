// Money helpers. Everything internal is paise (integer).

export const toPaise = (rupees) => Math.round(Number(rupees) * 100);

export const percentOf = (amount, percent) => Math.round((amount * Number(percent || 0)) / 100);
