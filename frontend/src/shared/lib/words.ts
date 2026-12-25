const list = new Intl.ListFormat('en')

export const listOf = (names: string[]) => list.format(names)

export const countOf = (count: number, noun: string) =>
  `${count} ${count === 1 ? noun : `${noun}s`}`
