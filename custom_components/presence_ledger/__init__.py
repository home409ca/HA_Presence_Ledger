"""Home Assistant adapter. Never persist coordinates."""
import asyncio
import logging
from datetime import timedelta
from pathlib import Path
import time

import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import callback, SupportsResponse
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.service import async_register_admin_service

from .const import DOMAIN,PANEL,TITLE,URL
from .coordinator import Ledger
from .storage import clean_config


class Runtime:
    def __init__(self,hass,ledger):
        self.hass=hass
        self.ledger=ledger
        self.lock=asyncio.Lock()
        self.unsubscribe=None
        self.stopped=False
        self.states={}
        self.last=None
        self.listeners=set()

    @callback
    def listen(self):
        if self.unsubscribe:
            self.unsubscribe()
        self.ids={e for p in self.ledger.config["people"].values() if p["active"] for e in [*p["sources"],*p["zones"]]}
        self.unsubscribe=(async_track_state_change_event(self.hass,list(self.ids),self.changed)
                          if self.ids else None)

    @callback
    def stop_listening(self):
        if self.unsubscribe:
            self.unsubscribe()
            self.unsubscribe=None

    @callback
    def changed(self,event):
        self.hass.async_create_task(self.refresh())

    async def refresh(self,*args,restart=False,force=False):
        async with self.lock:
            if self.stopped:
                return
            states={}
            for e in self.ids:
                s=self.hass.states.get(e)
                if s and s.state not in ("unknown","unavailable"):
                    states[e]=s.name if e.startswith("zone.") else s.state
            now=int(time.time())
            if not force and states==self.states and self.last and now-self.last<10:
                return
            await self.hass.async_add_executor_job(self.ledger.tick,states,now,restart)
            self.states,self.last=states,now
            for fn in tuple(self.listeners):
                fn()

    async def call(self,op,args):
        async with self.lock:
            if self.stopped:
                raise ValueError("Integracja wyłączona")
            result=await self.hass.async_add_executor_job(self.ledger.request,op,args,int(time.time()))
            if op=="settings":
                self.listen()
            if op=="read":
                result["states"]=self.states
        if op not in ("read","day","work_edit"):
            await self.refresh(force=True)
        return result


@websocket_api.websocket_command({vol.Required("type"):DOMAIN+"/request",
                                  vol.Required("op"):vol.In(["read","visit","day","work_edit","settings","purge","purge_zone"]),
                                  vol.Required("args"):dict})
@websocket_api.require_admin
@websocket_api.async_response
async def request(hass,connection,msg):
    try:
        result=await hass.data[DOMAIN].call(msg["op"],msg["args"])
    except ValueError as err:
        connection.send_error(msg["id"],"invalid_data",str(err))
        return
    except (TypeError,KeyError,AttributeError,OverflowError,IndexError) as err:
        logging.getLogger(__name__).exception("Presence Ledger request failed (%s)",msg["op"])
        label={"day":"Zapis dnia","work_edit":"Korekta pracy","read":"Odczyt historii",
               "visit":"Zmiana pobytu"}.get(msg["op"],"Zmiana danych")
        connection.send_error(msg["id"],"invalid_data",
                              f"{label} nie powiodła się ({type(err).__name__}). Sprawdź dziennik HA.")
        return
    connection.send_result(msg["id"],result)


async def async_setup(hass,config):
    await hass.http.async_register_static_paths([StaticPathConfig(URL,str(Path(__file__).with_name("ledger.js")),False)])
    # Also load the custom elements when Lovelace is opened before the panel.
    frontend.add_extra_js_url(hass, URL+"?v=0.2.3")
    websocket_api.async_register_command(hass,request)

    async def service(call):
        try:
            result=await hass.data[DOMAIN].call(call.data["operation"],call.data["data"])
        except (ValueError,TypeError,KeyError,AttributeError,OverflowError,IndexError) as err:
            raise ServiceValidationError("Sprawdź dane i dostępność integracji") from err
        return {"result":result}

    async_register_admin_service(hass,DOMAIN,"manage",service,
        schema=vol.Schema({vol.Required("operation"):vol.In(["visit","day","read"]),vol.Required("data"):dict}),
        supports_response=SupportsResponse.ONLY)
    return True


async def async_setup_entry(hass,entry):
    path=hass.config.path(".storage","presence_ledger.sqlite")
    ledger=await hass.async_add_executor_job(Ledger,path,entry.data["initial"])
    initial=clean_config(entry.data["initial"])
    if initial!=entry.data["initial"]:
        hass.config_entries.async_update_entry(entry,data={**entry.data,"initial":initial})
    run=Runtime(hass,ledger)
    entry.runtime_data=hass.data[DOMAIN]=run
    await panel_custom.async_register_panel(hass,webcomponent_name="presence-ledger-panel",
        frontend_url_path=PANEL,sidebar_title=entry.title,sidebar_icon="mdi:calendar-clock",
        module_url=URL+"?v=0.2.3",require_admin=True)
    run.listen()
    entry.async_on_unload(run.stop_listening)
    entry.async_on_unload(async_track_time_interval(hass,run.refresh,timedelta(seconds=15)))
    await run.refresh(restart=True)
    await hass.config_entries.async_forward_entry_setups(entry,["binary_sensor"])
    return True


async def async_unload_entry(hass,entry):
    if not await hass.config_entries.async_unload_platforms(entry,["binary_sensor"]):
        return False
    run=entry.runtime_data
    async with run.lock:
        run.stopped=True
        hass.data.pop(DOMAIN,None)
        frontend.async_remove_panel(hass,PANEL)
    return True
