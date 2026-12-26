import {
  Apple,
  Armchair,
  Axe,
  Box,
  Compass,
  DoorOpen,
  Droplets,
  FileText,
  Flame,
  Flower2,
  Gem,
  Grid,
  Home,
  Lamp,
  Leaf,
  Mountain,
  Radio,
  Square,
  Trees,
  UtensilsCrossed,
  Waves,
  Wrench,
} from 'lucide-react';
import { ITEMS } from '../game/data';
import type { ItemId } from '../game/types';

export function ItemIcon({ itemId, className = 'w-5 h-5' }: { itemId: ItemId; className?: string }) {
  const color = ITEMS[itemId]?.color || '#e2e8f0';
  const style = { color };

  switch (itemId) {
    case 'wood':
    case 'wooden_plank':
      return <Trees className={className} style={style} />;
    case 'stone':
      return <Mountain className={className} style={style} />;
    case 'fiber':
    case 'rope':
      return <Waves className={className} style={style} />;
    case 'leaves':
      return <Leaf className={className} style={style} />;
    case 'coconut':
    case 'apple':
    case 'fruit':
      return <Apple className={className} style={style} />;
    case 'mushroom':
      return <UtensilsCrossed className={className} style={style} />;
    case 'fresh_water':
    case 'water_flask':
      return <Droplets className={className} style={style} />;
    case 'flower':
      return <Flower2 className={className} style={style} />;
    case 'crystal':
      return <Gem className={className} style={style} />;
    case 'scrap_metal':
      return <Wrench className={className} style={style} />;
    case 'signal_chip':
      return <Radio className={className} style={style} />;
    case 'research_note':
      return <FileText className={className} style={style} />;
    case 'stone_axe':
      return <Axe className={className} style={style} />;
    case 'b_shelter':
    case 'b_roof':
      return <Home className={className} style={style} />;
    case 'b_campfire':
      return <Flame className={className} style={style} />;
    case 'b_floor':
    case 'b_wall':
      return <Square className={className} style={style} />;
    case 'b_door':
      return <DoorOpen className={className} style={style} />;
    case 'b_window':
      return <Grid className={className} style={style} />;
    case 'b_storage':
      return <Box className={className} style={style} />;
    case 'b_chair':
    case 'b_table':
      return <Armchair className={className} style={style} />;
    case 'b_torch':
      return <Lamp className={className} style={style} />;
    default:
      return <Compass className={className} style={style} />;
  }
}
