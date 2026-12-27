// TapTap 容器未实测。网页存档随当前站点和浏览器保存。
import { browserPlatform, emptySocial, localStore } from './web';

export function createTaptapPlatform() {
  return browserPlatform('taptap', localStore(), emptySocial());
}
