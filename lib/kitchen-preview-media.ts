import {namedMealIllustration} from "./meal-illustration";
/** Explicitly illustrative media for the owner's requested kitchen preview. */
export function kitchenPreviewPhoto(product:{name:string;kitchen?:string}){
 const named=namedMealIllustration({name:product.name,category:/sattu|lime|lemon|nimbu/i.test(product.name)?"VEGETARIAN":undefined});
 if(named)return named;
 if(product.kitchen?.trim().toLowerCase()!=="sonali home cuisine")return null;
 const name=product.name.trim().toLowerCase();
 if(name==="mango pickle")return "/assets/sonali-mango-pickle-illustration-v1.jpg";
 if(name==="coconut ladoo")return "/assets/sonali-coconut-ladoo-illustration-v1.jpg";
 if(/^(chhena|chenna|chena)\s+(poda|podo)$/.test(name))return "/assets/sonali-chhena-poda-illustration-v1.webp";
 if(/\bsattu\b/.test(name))return "/assets/sonali-sattu-illustration-v1.webp";
 return null;
}
