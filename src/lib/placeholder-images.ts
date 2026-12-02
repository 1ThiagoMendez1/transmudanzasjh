import {marketingImage} from './marketing-image';
import data from './placeholder-images.json';

export type ImagePlaceholder = {
  id: string;
  description: string;
  imageUrl: string;
  imageHint: string;
};

export const PlaceHolderImages: ImagePlaceholder[] = data.placeholderImages.map(item=>({...item,imageUrl:marketingImage(item.imageUrl)}));
