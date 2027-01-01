import React from 'react'

export default function Brand({href='#home'}){
 return <a href={href} className="brand" aria-label="Waygo 远行首页">
  <img src="./mark.svg" alt=""/>Waygo<small className="brandCN">远行</small>
 </a>
}
