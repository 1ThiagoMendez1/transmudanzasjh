'use client';
import {useEffect,useState} from 'react';
import {Navigation} from '@/components/Navigation';
import {operation} from '@/lib/api';
type Summary={quotes:number,journeys:number,completed:number,expenses:number};
export default function Reports(){
 const [summary,setSummary]=useState<Summary|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{operation<Summary>('report').then(setSummary).catch(()=>setFailed(true));},[]);
 const rows=summary?[['Cotizaciones',summary.quotes],['Rutas registradas',summary.journeys],['Rutas finalizadas',summary.completed],['Gastos registrados (COP)',summary.expenses]] as const:[];
 function download(){const link=document.createElement('a'),url=URL.createObjectURL(new Blob(['Indicador,Valor\n'+rows.map(row=>row.join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));link.href=url;link.download='reporte-operativo.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <main className="p-6 md:pl-32"><Navigation/><h1 className="text-3xl font-bold">Reportes</h1><p className="my-5">Totales de la operación registrada.</p>{!summary?<p>{failed?'No se pudo cargar el reporte.':'Cargando…'}</p>:<><dl className="grid gap-4 md:grid-cols-2">{rows.map(([name,value])=><div key={name} className="glass-card rounded-xl p-5"><dt>{name}</dt><dd className="text-2xl font-bold">{value.toLocaleString('es-CO')}</dd></div>)}</dl><button onClick={download} className="mt-6 rounded bg-primary px-4 py-2 text-white">Exportar CSV</button></>}</main>;
}
