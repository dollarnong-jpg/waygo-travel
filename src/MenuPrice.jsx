import React from 'react'
import {menuPrice,bands} from './mealPrices'
export default function MenuPrice({r}){
 const price=menuPrice(r)
 if(!price)return r.level?<span>价位 · {bands[r.level]}</span>:<span>价位待查</span>
 return <span className="menuPrice"><b>{price.description}</b>　<a href={price.url} target="_blank" rel="noreferrer">{price.date} 价格来源 ↗</a></span>
}
