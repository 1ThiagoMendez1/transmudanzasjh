'use client';
import {useRouter} from 'next/navigation';
export default function TrackingLookup(){const router=useRouter();return <main className="mx-auto max-w-lg p-8"><h1 className="text-3xl font-bold">Rastrea tu envío</h1><form className="mt-6 flex gap-2" onSubmit={e=>{e.preventDefault();const id=String(new FormData(e.currentTarget).get('guide')||'').trim();if(id)router.push('/tracking/'+encodeURIComponent(id));}}><input name="guide" aria-label="Número de guía" placeholder="Número de guía" required className="rounded border p-3"/><button>Consultar</button></form></main>;}
