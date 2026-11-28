// Types for the Emscripten output of wasm/surge/build.sh
export interface SurgeModule {
  callMain(args: string[]): number;
}
export default function createSurge(options: {
  print?: (line: string) => void;
  printErr?: (line: string) => void;
}): Promise<SurgeModule>;
