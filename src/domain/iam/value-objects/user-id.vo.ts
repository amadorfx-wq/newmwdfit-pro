export type UserId = Readonly<{
  readonly _brand: unique symbol;
  readonly value: string;
}>;
