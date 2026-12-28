import imageModule from "next/dist/shared/lib/image-external.js";
export default imageModule.default ?? imageModule;
export const getImageProps = imageModule.getImageProps;
