'use client';

import { useEffect, useState } from 'react';
import { api, type Subject } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { toBn } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

interface SubjectForm {
  name: string;
  code: string;
  className: string;
  type: string;
}

const emptyForm: SubjectForm = { name: '', code: '', className: 'Five', type: 'Theory' };

export default function SubjectsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [list, setList] = useState<Subject[]>([]);
  const [cls, setCls] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<SubjectForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const load = async () => {
    const r = await api.get<Subject[]>(
      '/api/subjects?division=' + encodeURIComponent(divisionKey) + '&className=' + encodeURIComponent(cls),
    );
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cls, divisionKey]);

  const save = async () => {
    const r = await api.post<{ id: number }>('/api/subjects', { ...(editId ? { id: editId } : {}), ...form, division: divisionKey });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('সংরক্ষিত হয়েছে।'));
    setForm(emptyForm);
    setEditId(null);
    load();
  };

  const del = async (id: number) => {
    if (!confirm(t('এই বিষয় মুছবেন?'))) return;
    const r = await api.del<{ deleted: boolean }>('/api/subjects/' + encodeURIComponent(id));
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('বিষয় ও শ্রেণি')}</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>{t('শ্রেণি দিয়ে ফিল্টার')}</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">{t('সব শ্রেণি')}</option>
            {classNames.map((c) => (
              <option key={c} value={c}>
                {fmt.classLabel(c, labelBn(c))}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{t('মোট বিষয়')}</label>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{fmt.num(list.length)}</div>
        </div>
      </div>
      <div className="panel">
        <h2>{editId ? t('বিষয় সম্পাদনা') : t('নতুন বিষয়')}</h2>
        <div className="row">
          <div>
            <label>{t('বিষয়ের নাম *')}</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label>{t('কোড')}</label>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <div>
            <label>{t('শ্রেণি')}</label>
            <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>
              {classNames.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>{t('ধরন')}</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="Theory">{t('তত্ত্বীয়')}</option>
              <option value="Practical">{t('ব্যবহারিক')}</option>
            </select>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn" onClick={save}>
            {t('সংরক্ষণ')}
          </button>{' '}
          {editId && (
            <button
              className="btn secondary"
              onClick={() => {
                setEditId(null);
                setForm(emptyForm);
              }}
            >
              {t('বাতিল')}
            </button>
          )}
        </div>
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>{t('নাম')}</th>
              <th>{t('কোড')}</th>
              <th>{t('শ্রেণি')}</th>
              <th>{t('ধরন')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.code}</td>
                <td>{fmt.className(s.className)}</td>
                <td>{fmt.subjectType(s.type)}</td>
                <td>
                  <button
                    className="btn small secondary"
                    onClick={() => {
                      setForm({ name: s.name, code: s.code || '', className: s.className, type: s.type || 'Theory' });
                      setEditId(s.id);
                    }}
                  >
                    {t('সম্পাদনা')}
                  </button>{' '}
                  <button className="btn small danger" onClick={() => del(s.id)}>
                    {t('মুছুন')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <EmptyState kind="subjects">{t('কোনো বিষয় পাওয়া যায়নি।')}</EmptyState>}
      </div>
    </div>
  );
}
