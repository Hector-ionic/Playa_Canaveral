import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { FaHome, FaSpinner, FaEye, FaEyeSlash } from "react-icons/fa";
import { registrar, loginUsuario } from "../services/api";

export default function AuthPage({ modo = "login", onAuth }) {
  const [tab, setTab]             = useState(modo); // login | registro
  const [form, setForm]           = useState({ nombre:"", telefono:"", ci:"", fechaNacimiento:"", email:"", password:"", confirmar:"" });
  const [error, setError]         = useState("");
  const [cargando, setCargando]   = useState(false);
  const [verPass, setVerPass]     = useState(false);
  const navigate = useNavigate();

  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const handleSubmit = async () => {
    setError(""); setCargando(true);
    try {
      let res;
      if (tab === "registro") {
        if (!form.nombre||!form.ci||!form.fechaNacimiento||!form.telefono||!form.password)
          return setError("Completa todos los campos obligatorios");
        if (form.password !== form.confirmar)
          return setError("Las contraseñas no coinciden");
        if (form.password.length < 6)
          return setError("La contraseña debe tener al menos 6 caracteres");
        res = await registrar(form);
      } else {
        if ((!form.ci && !form.codigoUsuario) || !form.password)
          return setError("Ingresa tu CI o código de usuario y contraseña");
        res = await loginUsuario({ ci: form.ci, codigoUsuario: form.codigoUsuario, password: form.password });
      }
      if (res.error) return setError(res.error);
      localStorage.setItem("user_token", res.token);
      localStorage.setItem("user_codigo", res.codigoUsuario);
      localStorage.setItem("user_nombre", res.nombre);
      if (onAuth) onAuth(res);
      navigate("/mi-cuenta");
    } catch (e) { setError(e.message); }
    finally { setCargando(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex items-center justify-center px-4 pt-16">
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700 shadow-xl p-8 w-full max-w-md">

        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
            <FaHome className="text-primary" size={28}/>
          </div>
          <h1 className="text-xl font-black text-slate-800 dark:text-white">PLAYA CAÑAVERAL</h1>
          <p className="text-slate-400 dark:text-slate-300 text-sm mt-1">Bermejo, Tarija</p>
        </div>

        {/* Tabs */}
        <div className="flex bg-slate-100 dark:bg-slate-700 rounded-xl p-1 mb-6">
          {[["login","Iniciar Sesión"],["registro","Crear Cuenta"]].map(([k,l]) => (
            <button key={k} onClick={()=>{setTab(k);setError("");}}
              className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all
                ${tab===k ? "bg-white dark:bg-slate-600 text-slate-800 dark:text-white shadow-sm" : "text-slate-500 dark:text-slate-400"}`}>
              {l}
            </button>
          ))}
        </div>

        {error && <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 text-red-600 dark:text-red-400 text-xs rounded-xl px-4 py-3 mb-4">{error}</div>}

        <div className="space-y-3">
          {tab === "registro" && (
            <input type="text" placeholder="Nombre completo *" value={form.nombre}
              onChange={e=>set("nombre",e.target.value)}
              className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"/>
          )}

          <input type="text" placeholder={tab==="login" ? "CI o código de usuario" : "Carnet de identidad *"}
            value={tab==="login" ? (form.ci||form.codigoUsuario) : form.ci}
            onChange={e => tab==="login"
              ? (/^\d{6,10}[A-Z]?$/.test(e.target.value.toUpperCase()) ? set("codigoUsuario",e.target.value.toUpperCase()) : set("ci",e.target.value))
              : set("ci",e.target.value)}
            className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"/>

          {tab === "registro" && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-400 dark:text-slate-300 uppercase tracking-wider mb-1">Fecha de nacimiento *</label>
                <input type="date" value={form.fechaNacimiento} onChange={e=>set("fechaNacimiento",e.target.value)}
                  className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"/>
              </div>
              <input type="text" placeholder="WhatsApp / Teléfono *" value={form.telefono} onChange={e=>set("telefono",e.target.value)}
                className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"/>
              <input type="email" placeholder="Correo electrónico (opcional)" value={form.email} onChange={e=>set("email",e.target.value)}
                className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"/>
            </>
          )}

          <div className="relative">
            <input type={verPass?"text":"password"} placeholder="Contraseña *" value={form.password}
              onChange={e=>set("password",e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&handleSubmit()}
              className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 pr-11 text-sm outline-none focus:border-primary transition-colors"/>
            <button type="button" onClick={()=>setVerPass(v=>!v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {verPass ? <FaEyeSlash size={16}/> : <FaEye size={16}/>}
            </button>
          </div>

          {tab === "registro" && (
            <input type={verPass?"text":"password"} placeholder="Confirmar contraseña *" value={form.confirmar}
              onChange={e=>set("confirmar",e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&handleSubmit()}
              className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition-colors"/>
          )}

          <button onClick={handleSubmit} disabled={cargando}
            className="w-full bg-primary hover:bg-primaryHover text-white font-black py-3.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 mt-2">
            {cargando && <FaSpinner className="animate-spin" size={14}/>}
            {cargando ? "Procesando..." : tab==="login" ? "Iniciar Sesión" : "Crear Mi Cuenta"}
          </button>
        </div>

        {tab === "registro" && (
          <p className="text-xs text-slate-400 dark:text-slate-500 text-center mt-4">
            Al crear tu cuenta recibirás un código de cliente único para hacer seguimiento de tu reserva.
          </p>
        )}

        <div className="text-center mt-5">
          <Link to="/" className="text-xs text-slate-400 hover:text-primary transition-colors">← Volver al inicio</Link>
        </div>
      </div>
    </div>
  );
}
