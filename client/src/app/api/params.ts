import { HttpParams } from '@angular/common/http';

export interface PageParams {
  page?: number;
  pageSize?: number;
}

export function toParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '' || value === false) continue;
    if (Array.isArray(value)) value.forEach((v) => (params = params.append(key, v)));
    else params = params.set(key, value);
  }
  return params;
}
