import packageInfo from '../package.json';

/**
 * 应用信息集中放这里,关于页和检查更新都从这一份读。
 * 版本号跟 package.json 保持一致;发版时改 package.json 就够了。
 */
export const APP_NAME = '透视筑检';
export const APP_VERSION = packageInfo.version;
export const BUILD_TIME = __BUILD_TIME__;
export const BUILD_COMMIT = __BUILD_COMMIT__;
export const APP_REPO = 'https://github.com/houli562-art/bimxrayapp';
export const APP_SITE = 'https://bim.chenshen.site/';
export const APP_DEVELOPER = 'houli562-art';
export const APP_DEVELOPER_URL = 'https://github.com/houli562-art';
// 用户提供的地址只有 houli562@gmail,按 Gmail 补全为 .com;有误改这里。
export const APP_EMAIL = 'houli562@gmail.com';
