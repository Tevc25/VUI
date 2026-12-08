// Variant B of "Simulacija porabe": the result is shown in a sticky panel next to the device buttons,
// with the overrun status and the penalty as the most prominent values, so no scrolling is needed.
import { useEffect, useState } from 'react';
import { auth } from 'src/firebase-config';
import {
  getAvailableDevices,
  simulateUsage,
  getAgreedPowers,
  SimulationRequest,
  getKiloWattHourPrice,
  getCurrentTariff,
  getToplotnPower,
  getClientTemparature,
  getCurrentWorkinGpowerToplotna,
} from 'src/index';
import { trackEvent } from 'src/utils/abTest';
import { MdIron } from 'react-icons/md';
import {
  FaTv,
  FaLaptop,
  FaFan,
  FaSnowflake,
  FaShower,
  FaTshirt,
  FaPlug,
  FaUtensils,
  FaDesktop,
  FaFrown,
  FaSmile,
} from 'react-icons/fa';
import { Accordion } from 'flowbite-react';
import instructions1 from '../../assets/images/instructions/instructions1.png';
import instructions3 from '../../assets/images/instructions/instructions3.png';
import '../../css/theme/accordion.css';

const deviceIcons: Record<string, JSX.Element> = {
  'Sušilni stroj': <FaTshirt />,
  'Bojler': <FaShower />,
  'Električni štedilnik': <FaUtensils />,
  'Likalnik': <MdIron />,
  'Pečica': <FaPlug />,
  'Fen': <FaFan />,
  'Klima': <FaSnowflake />,
  'Pomivalni stroj': <FaUtensils />,
  'Pralni stroj': <FaTshirt />,
  'TV': <FaTv />,
  'Računalnik': <FaDesktop />,
  'Prenosnik': <FaLaptop />,
};

const devicePowerMap: Record<string, number> = {
  'Sušilni stroj': 4000,
  'Bojler': 3500,
  'Električni štedilnik': 3000,
  'Likalnik': 2200,
  'Pečica': 2000,
  'Fen': 1500,
  'Klima': 1500,
  'Pomivalni stroj': 1000,
  'Pralni stroj': 800,
  'TV': 400,
  'Računalnik': 300,
  'Prenosnik': 100,
};

export const SimulatePowerB = () => {
  const [availableDevices, setAvailableDevices] = useState<string[]>([]);
  const [selectedDevices, setSelectedDevices] = useState<string[]>([]);
  const [result, setResult] = useState<any | null>(null);
  const [agreedPowers, setAgreedPowers] = useState<Record<number, number>>({});
  const [loadingPowers, setLoadingPowers] = useState(true);
  const [priceTariff, setPriceTariff] = useState<number>(0);
  const [tariff, setTariff] = useState<string | null>(null);
  const [uid, setUid] = useState<string>('');

  const [isToplotnaWorking, setIsToplotnaWorking] = useState(false);
  const [toplotnaPower, setToplotnaPower] = useState('');
  const [toplotnaTemp, setToplotnaTemp] = useState('');
  const [outsideTemp, setOutsideTemp] = useState<number | undefined>();
  const [currentWorkingPower, setCurrentWorkingPower] = useState<number | undefined>();

  useEffect(() => {
    getAvailableDevices().then(setAvailableDevices);
  }, []);

  useEffect(() => {
    const fetchPowers = async () => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        setUid(user.uid);
        const data = await getAgreedPowers(user.uid);
        const defaultPowers = { 1: 4000, 2: 4000, 3: 4000, 4: 4000, 5: 4000 };
        setAgreedPowers({ ...defaultPowers, ...data });
      } catch (err) {
        setAgreedPowers({ 1: 4000, 2: 4000, 3: 4000, 4: 4000, 5: 4000 });
      } finally {
        setLoadingPowers(false);
      }
    };
    fetchPowers();
  }, []);

  const getDayType = (): 'DELOVNI_DAN' | 'DELA_PROST_DAN' => {
    return 'DELOVNI_DAN';
  };

  useEffect(() => {
    if (loadingPowers) return;
    const timeout = setTimeout(() => {
      const simulate = async () => {
        if (selectedDevices.length === 0) {
          setResult(null);
          setPriceTariff(0);
          return;
        }
        const request: SimulationRequest = {
          selectedDevices,
          agreedPowers,
          season: 'VISJA',
          dayType: getDayType(),
        };
        const simResult = await simulateUsage(request);

        let totalUsedPower = simResult.totalUsedPower;
        if (currentWorkingPower && currentWorkingPower > 0) {
          totalUsedPower += currentWorkingPower * 1000;
        }
        const powerUsed = totalUsedPower / 1000;

        setResult({
          ...simResult,
          totalUsedPower,
        });

        const simPrice = await getKiloWattHourPrice(powerUsed, uid);
        setPriceTariff(parseFloat(simPrice.toFixed(2)));

        const currentTariff = await getCurrentTariff(uid);
        setTariff(currentTariff.type);
      };
      simulate();
    }, 300);
    return () => clearTimeout(timeout);
  }, [selectedDevices, agreedPowers, loadingPowers, currentWorkingPower]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const toplotnaData = (await getToplotnPower(uid)) as any;
        const temp = Object.values(toplotnaData)[1];
        const currentPower = await getCurrentWorkinGpowerToplotna(uid);
        setCurrentWorkingPower(currentPower);
        if (toplotnaData) {
          setToplotnaPower(toplotnaData?.power?.toString() || '');
          setToplotnaTemp(String(temp));
        }
      } catch (err) {}
    })();
  }, [uid]);

  useEffect(() => {
    (async () => {
      const data = await getClientTemparature();
      setOutsideTemp(data?.temp);
    })();
  }, []);

  // A/B test: Clarity events when a simulation result is shown / the test task (3 devices, overrun) is reached
  useEffect(() => {
    if (!result) return;
    trackEvent('simulacija_rezultat');
    const task = ['Sušilni stroj', 'Bojler', 'Pečica'].every((d) => selectedDevices.includes(d));
    if (task && result.totalUsedPower > result.agreedPower) trackEvent('naloga2_prekoracitev_prikazana');
  }, [result]);

  function getTotalUsedPowerWithToplotna() {
    if (!result) return 0;
    if (currentWorkingPower && currentWorkingPower > 0) {
      return result.totalUsedPower;
    }
    return result.totalUsedPower;
  }

  useEffect(() => {
    if (currentWorkingPower && currentWorkingPower > 0) {
      setIsToplotnaWorking(true);
    } else {
      setIsToplotnaWorking(false);
    }
  }, [currentWorkingPower]);

  const over = !!result && getTotalUsedPowerWithToplotna() > result.agreedPower;
  const penalty = result ? result.timeBlockPrice * ((getTotalUsedPowerWithToplotna() - result.agreedPower) / 1000) : 0;

  return (
    <div className="rounded-xl dark:shadow-dark-md shadow-md bg-white dark:bg-darkgray p-6 relative w-full break-words">
      <div className="p-4 space-y-4">
        <h2 className="text-3xl font-bold mb-2 text-center">Izberi naprave</h2>
        <p className="text-gray-600 text-lg max-w-2xl mx-auto text-center">
          Izberi naprave, ki bi jih uporabljal hkrati. Rezultat se sproti prikaže na desni.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-3 gap-3">
            {availableDevices
              .filter((device) => devicePowerMap[device] !== undefined)
              .map((device) => (
                <button
                  key={device}
                  type="button"
                  aria-pressed={selectedDevices.includes(device)}
                  className={`flex items-center space-x-2 p-3 border rounded-xl transition-all text-left ${selectedDevices.includes(device) ? 'bg-blue-100 border-blue-500' : 'bg-white hover:bg-gray-100'}`}
                  onClick={() =>
                    setSelectedDevices((prev) =>
                      prev.includes(device) ? prev.filter((d) => d !== device) : [...prev, device]
                    )
                  }
                >
                  <span className="text-lg">{deviceIcons[device] || <FaPlug />}</span>
                  <span>
                    {device} ({(devicePowerMap[device] / 1000).toFixed(2)} kW)
                  </span>
                </button>
              ))}
          </div>

          <aside
            aria-live="polite"
            className={`lg:col-span-2 lg:sticky lg:top-6 rounded-xl border p-5 space-y-4 ${over ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'}`}
          >
            <h3 className="text-lg font-semibold">Rezultat simulacije</h3>
            {!result ? (
              <p className="text-gray-700">Izberi vsaj eno napravo.</p>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{over ? <FaFrown className="text-red-600" /> : <FaSmile className="text-green-700" />}</span>
                  <span className={`text-2xl font-bold ${over ? 'text-red-700' : 'text-green-800'}`}>
                    {over ? 'Prekoračitev moči' : 'Moč je v redu'}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-sm text-gray-700 mb-1">
                    <span>Poraba {(getTotalUsedPowerWithToplotna() / 1000).toFixed(2)} kW</span>
                    <span>Dogovorjeno {(result.agreedPower / 1000).toFixed(2)} kW</span>
                  </div>
                  <div className="h-3 rounded-full bg-gray-200 overflow-hidden" aria-hidden="true">
                    <div
                      className={`h-full ${over ? 'bg-red-600' : 'bg-green-600'}`}
                      style={{ width: `${Math.min(100, (getTotalUsedPowerWithToplotna() / result.agreedPower) * 100)}%` }}
                    />
                  </div>
                </div>
                {over && (
                  <div className="rounded-lg bg-white border border-red-300 p-4">
                    <p className="text-sm text-gray-700">Kazen za vsakih 15 minut s takšno močjo</p>
                    <p className="text-3xl font-bold text-red-700">{penalty.toFixed(2)} €</p>
                  </div>
                )}
                <dl className="grid grid-cols-2 gap-y-1 text-sm text-gray-700">
                  <dt>Časovni blok</dt><dd className="text-right font-medium">{result.currentBlock}</dd>
                  <dt>Tarifa</dt><dd className="text-right font-medium">{tariff}</dd>
                  <dt>Strošek tarife na uro</dt><dd className="text-right font-medium">{priceTariff} €</dd>
                  {over && (<><dt>Skupaj približno</dt><dd className="text-right font-medium">{(priceTariff + penalty).toFixed(2)} €</dd></>)}
                </dl>
                {!!currentWorkingPower && currentWorkingPower > 0 && (
                  <p className="text-sm text-purple-700">Vključena poraba toplotne črpalke: +{currentWorkingPower} kW</p>
                )}
              </>
            )}
          </aside>
        </div>

        <div className="mt-6 text-purple-700 text-sm text-center">
          {isToplotnaWorking ? (
            <p className="font-medium">
              Toplotna črpalka se lahko avtomatsko vklopi, ker je zunanja temperatura približno {outsideTemp ?? 'X'}°C.
              <br />
              Vi imate nastavljen vklop toplotne črpalke pri {toplotnaTemp} °C. Vaša nastavljena poraba toplotne črpalke
              je {toplotnaPower} kW.
            </p>
          ) : (
            <p className="font-medium">
              Trenutno ni verjetnosti, da bi se toplotna črpalka vklopila – zunanja temperatura je {outsideTemp ?? 'X'}
              °C.
            </p>
          )}
        </div>

        <div className="mt-8 bg-white p-4 rounded-xl">
          <Accordion collapseAll>
            <Accordion.Panel>
              <Accordion.Title>Kaj pomeni obračunska moč?</Accordion.Title>
              <Accordion.Content>
                <div className="accordion-content-transition">
                  <p className="text-sm text-gray-700">
                    Obračunska moč je količina električne moči, ki jo uporabnik zagotovi, da bo potrebna za napajanje
                    svojih naprav v določenem časovnem bloku. Če uporabnik preseže to dogovorjeno moč, lahko plača višjo
                    omrežninsko tarifo.
                  </p>
                  <p className="mt-4 text-sm text-gray-600">
                    Na spodnjih slikah si lahko ogledate postopek, kako preveriti svojo obračunsko moč na portalu{' '}
                    <a href="https://mojelektro.si" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
                      mojelektro.si
                    </a>
                    :
                  </p>
                  <div className="mt-4 space-y-4">
                    <img src={instructions1} alt="Koraki 1–2" className="rounded-md border shadow-sm" />
                    <img src={instructions3} alt="Koraki 3–6" className="rounded-md border shadow-sm" />
                  </div>
                </div>
              </Accordion.Content>
            </Accordion.Panel>
          </Accordion>
        </div>
      </div>
    </div>
  );
};

export default SimulatePowerB;
