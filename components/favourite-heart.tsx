export function FavouriteHeart({saved=false}:{saved?:boolean}){
 return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill={saved?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.7 5.6a5.1 5.1 0 0 0-7.2 0L12 7.1l-1.5-1.5a5.1 5.1 0 0 0-7.2 7.2L12 21l8.7-8.2a5.1 5.1 0 0 0 0-7.2Z"/></svg>;
}
