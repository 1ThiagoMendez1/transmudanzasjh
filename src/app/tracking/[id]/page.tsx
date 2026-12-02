import {db} from '@/server/core';
import {notFound} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Tracking({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const row=(await db.query('SELECT status,progress FROM journeys WHERE id=$1',[id])).rows[0];if(!row)notFound();
 return <main className="mx-auto max-w-xl p-8"><h1 className="text-3xl font-bold">Rastreo de envío</h1><p>Guía {id}</p><p className="my-6">{row.status}</p><progress max={100} value={row.progress} aria-label="Avance"/><p>{row.progress}%</p></main>;
}
