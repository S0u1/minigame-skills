import source from './text.ts?raw';

// 原表只含中文与标点，以便对整份界面文案做字符检查。
export const [copy] = JSON.parse(source) as [Record<string, string>];
