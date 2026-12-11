/** 图片资源通过 Vite 返回构建后地址。 */
declare module '*.png' {
  const source:string;
  export default source;
}
declare module '*.webp' {
  const source:string;
  export default source;
}
declare module '*.svg' {
  const source: string;
  export default source;
}
