import { boot } from './core/game';
import { createWechatPlatform } from './platform/wechat';

void boot(createWechatPlatform(__TITLE__), __TITLE__, __SLUG__).catch(console.error);
