export type LayerId = 'subsolo' | 'superficie' | 'tokens';
export interface Point { x: number; y: number }
export interface Camera { x: number; y: number; zoom: number }
export interface MapLayer { id: LayerId; name: string; visible: boolean; locked: boolean; opacity: number }
/** x,y = centro, em pixels do mundo; rotation em graus. */
export interface MapObject { id: string; layer: LayerId; name: string; x: number; y: number; width: number; height: number; rotation: number; color: string; roof?: 'duas' | 'quatro'; shape?: 'retangulo' | 'l' | 't' | 'anexo' | 'patio' | 'torre'; floors?: number; path?: 'estrada' | 'rio' | 'muralha' | 'palicada'; pts?: number[]; thick?: number; tree?: 'comum' | 'pinheiro' | 'cerejeira' | 'seca' | 'arbusto' | 'montanha' | 'colina'; parts?: number[][]; depth?: number; wall?: 'reboco' | 'pedra' | 'madeira'; detail?: 'chamine' | 'placa' | 'forja' | 'sol' | 'bandeira' | 'relogio' | 'feno' | 'pas' | 'ameias' }
export interface GridSettings { type: 'none' | 'square' | 'hex'; size: number; metersPerCell: number }
export type Terrain = 'grama' | 'terra' | 'pedra' | 'areia' | 'neve' | 'agua' | 'apagar';
export interface Stroke { t: Terrain; r: number; pts: number[] }
export interface MapProject { terrain?: Stroke[]; version: 1; name: string; width: number; height: number; grid: GridSettings; layers: MapLayer[]; objects: MapObject[]; sun?: number; shadow?: number; depth?: number }
