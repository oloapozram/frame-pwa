// Stub declaration for minimatch -- @types/minimatch v6 is an empty stub.
// This satisfies the implicit type reference from @types/glob.
declare module "minimatch" {
  function minimatch(path: string, pattern: string, options?: minimatch.IOptions): boolean;
  namespace minimatch {
    interface IOptions {
      debug?: boolean;
      nobrace?: boolean;
      noglobstar?: boolean;
      dot?: boolean;
      noext?: boolean;
      nocase?: boolean;
      nonull?: boolean;
      matchBase?: boolean;
      nocomment?: boolean;
      nonegate?: boolean;
      flipNegate?: boolean;
    }
    function match(list: string[], pattern: string, options?: IOptions): string[];
    function filter(pattern: string, options?: IOptions): (element: string) => boolean;
    function makeRe(pattern: string, options?: IOptions): RegExp;
    const Minimatch: {
      new(pattern: string, options?: IOptions): {
        match(fname: string): boolean;
        regexp: RegExp | false;
      };
    };
  }
  export = minimatch;
}
