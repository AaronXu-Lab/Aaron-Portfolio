function r(t){return(Array.isArray(t)?t:[t]).flatMap(i=>i&&typeof i=="object"&&"file_id"in i&&typeof i.file_id=="string"&&i.file_id.startsWith("file_")?[i.file_id]:[])}export{r as i};
