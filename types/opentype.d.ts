// File: types/opentype.d.ts

declare module "opentype.js" {
  export type OpenTypePathCommand =
    | { type: "M"; x: number; y: number }
    | { type: "L"; x: number; y: number }
    | { type: "Q"; x1: number; y1: number; x: number; y: number }
    | { type: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
    | { type: "Z" };

  export interface OpenTypeBoundingBox {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }

  export interface OpenTypePath {
    commands: OpenTypePathCommand[];
    getBoundingBox(): OpenTypeBoundingBox;
  }

  export interface OpenTypeRenderOptions {
    kerning?: boolean;
    letterSpacing?: number;
    tracking?: number;
  }

  export interface OpenTypeFont {
    unitsPerEm: number;
    ascender: number;
    descender: number;
    charToGlyphIndex(char: string): number;
    getAdvanceWidth(
      text: string,
      fontSize?: number,
      options?: OpenTypeRenderOptions,
    ): number;
    getPath(
      text: string,
      x?: number,
      y?: number,
      fontSize?: number,
      options?: OpenTypeRenderOptions,
    ): OpenTypePath;
  }

  export function parse(buffer: ArrayBuffer): OpenTypeFont;
}
