import { dataService } from "./dataService";

export const api = {
  proveedores: {
    getActivos: () => dataService.getProveedores(),
    crear: (nombre, telefono) => dataService.saveProveedor({ nombre, telefono }),
    eliminar: (id) => dataService.deleteProveedor(id),
  },
  entradas: {
    guardarCompleta: (entradaData, listaPesadas) => {
      if (!entradaData?.usuario_id) {
        throw new Error("`usuario_id` es obligatorio para guardar una entrada.");
      }

      return dataService.guardarEntradaCompleta(entradaData, listaPesadas, entradaData.usuario_id);
    },
    getDisponibles: () => dataService.getEntradasDisponibles(),
  },
  humo: {
    getPendientes: () => dataService.getLotesEnHumo(),
    registrarEnvio: () => {
      throw new Error("Usa `dataService.enviarAAhumado` para registrar carretadas por lote.");
    },
    registrarRetorno: () => {
      throw new Error("Usa `dataService.guardarRecepcionHumo` para cerrar carretadas de humo.");
    },
  },
};
