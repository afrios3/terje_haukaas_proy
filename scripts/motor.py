import numpy as np

class Node:
    def __init__(self, name=None, coord=False, ngdl=3):
        if ngdl not in (2, 3):
            raise ValueError(f"ngdl={ngdl} no soportado (2: armadura, 3: pórtico)")
        self.name = name                    # numeración desde 1
        self.ngdl = ngdl                    # gdl por nudo
        self.coord = np.array(coord, dtype=float)
        # índices (base 0) de los gdl de la estructura asociados a este nudo
        self.idx = self._get_index()

    def _get_index(self):
        # nudo 1 -> [0, 1] (2 gdl) o [0, 1, 2] (3 gdl); nudo 2 -> [2, 3] o [3, 4, 5]; ...
        start = (self.name - 1) * self.ngdl
        return [start + k for k in range(self.ngdl)]

    def plot(self, ax):
        ax.plot(self.coord[0], self.coord[1], 'ro')
        ax.text(self.coord[0], self.coord[1], f'Node {self.name}', fontsize=12, ha='right')


class Element:
    def __init__(self, name=None, node_i=None, node_j=None, E=0.0, A=0.0, I=0.0, fy=1.0):
        # variables de entrada
        self.name = name
        self.node_i = node_i
        self.node_j = node_j

        if node_i.ngdl != node_j.ngdl:
            raise ValueError("node_i y node_j deben tener el mismo ngdl")
        self.ngdl = node_i.ngdl             # 2: armadura, 3: pórtico

        # propiedades de la barra
        self.E = E
        self.A = A
        self.I = I                          # solo se usa con ngdl = 3
        self.fy = fy

        # geometría
        self.length = self._get_length()
        self.theta_degrees, self.theta = self._get_theta()

        # gdl de la estructura que usa el elemento: [xi, yi, (θi), xj, yj, (θj)]
        # self.idx = node_i.idx + node_j.idx

    # ------------------------------------------------------------------ geometría
    def _get_length(self):
        return np.linalg.norm(self.node_j.coord - self.node_i.coord)

    def _get_theta(self):
        delta = self.node_j.coord - self.node_i.coord
        theta = np.arctan2(delta[1], delta[0])
        return np.degrees(theta), theta

    # ------------------------------------------------------------------ rigidez básica
    def _get_stiffness(self):
        """kb. 2 gdl: (1x1)   3 gdl: (3x3)  — Haukaas Ec. (18)"""
        E, A, I, L = self.E, self.A, self.I, self.length
        if self.ngdl == 2:
            kb = np.array([[E*A/L]])
        elif self.ngdl == 3:
            kb = np.array([[E*A/L, 0,         0],
                           [0,     4*E*I/L,   2*E*I/L],
                           [0,     2*E*I/L,   4*E*I/L]])
        return kb

    # ------------------------------------------------------------------ transformaciones
    def get_Tbl(self):
        """Básico <- Local.  2 gdl: (1x2)   3 gdl: (3x6)  — Haukaas Ec. (10)"""
        if self.ngdl == 2:
            Tbl = np.array([[-1, 1]])
        elif self.ngdl == 3:
            L = self.length
            Tbl = np.array([[-1,    0, 0, 1,   0, 0],
                            [ 0, -1/L, 1, 0, 1/L, 0],
                            [ 0, -1/L, 0, 0, 1/L, 1]])
        return Tbl

    def get_Tlg(self):
        """Local <- Global.  2 gdl: (2x4)   3 gdl: (6x6)  — Haukaas Ec. (11)"""
        c = np.cos(self.theta)
        s = np.sin(self.theta)
        if self.ngdl == 2:
            Tlg = np.array([[c, s, 0, 0],
                            [0, 0, c, s]])
        elif self.ngdl == 3:
            Tlg = np.array([[ c, s, 0,  0, 0, 0],
                            [-s, c, 0,  0, 0, 0],
                            [ 0, 0, 1,  0, 0, 0],
                            [ 0, 0, 0,  c, s, 0],
                            [ 0, 0, 0, -s, c, 0],
                            [ 0, 0, 0,  0, 0, 1]])
        return Tlg

    # ------------------------------------------------------------------ desplazamientos
    # obtener desplazamiento local a partir de desplazamiento global
    def get_l_disp(self, ug):
        # ug - desplazamientos globales de la estructura formato de entrada u=np.array([[0,0,x,y]]).reshape(-1,1)
        ug = np.array(ug)
        Tlg = self.get_Tlg()
        l_disp = Tlg @ ug
        return l_disp

    # obtener desplazamiento global a partir de desplazamiento local
    def get_b_disp(self, ul):
        # ul - desplazamientos locales del elemento
        ul = np.array(ul)
        Tbl = self.get_Tbl()
        b_disp = Tbl @ ul
        return b_disp

    # ------------------------------------------------------------------ fuerzas
    # obtener fuerza basica a partir de desplazamiento local
    # def get_b_force(self, ub):
    #     # ub - desplazamientos básicos del elemento
    #     ub = np.array(ub)
    #     kb = self._get_stiffness()
    #     b_force = kb @ ub
        
    #     # no se considera la fuerza axial de compresión (negativa) que exceda fy*A
        
    #     return b_force
    def get_b_force(self, ub, b=0.02):
        ub = np.array(ub, dtype=float).reshape(-1, 1)
        qb = self._get_stiffness() @ ub          # elástico (kb·ub): 1x1 armadura, 3x1 pórtico

        k  = self.E * self.A / self.length       # rigidez axial
        Ny = self.fy * self.A                    # fuerza de fluencia
        uy = Ny / k                              # deformación de fluencia
        u  = ub[0, 0]                            # componente axial (armadura y pórtico)

        if abs(u) > uy:                          # rama plástica (simétrica tracción/compresión)
            qb[0, 0] = np.sign(u) * (Ny + b * k * (abs(u) - uy))

        return qb
    
    # obtener fuerza local a partir de fuerza básica
    def get_l_force(self, fb):
        # fb - fuerzas básicas del elemento
        fb = np.array(fb)
        Tbl = self.get_Tbl()
        fl = Tbl.T @ fb
        return fl
    
    # obtener fuerza global a partir de fuerza local
    def get_g_force(self, fl):
        # fl - fuerzas locales del elemento
        fl = np.array(fl)
        Tlg = self.get_Tlg()
        fg = Tlg.T @ fl
        return fg

    def get_fg_from_ug(self, ug, b=0.02):
        # ug: [uxi, uyi, (θi), uxj, uyj, (θj)] -> 4 (2 GDL) o 6 (3 GDL) valores
        ug = np.asarray(ug, dtype=float).reshape(-1, 1)
        ul = self.get_l_disp(ug)     # Global -> Local   (Tlg)
        ub = self.get_b_disp(ul)     # Local  -> Básico  (Tbl)
        qb = self.get_b_force(ub, b)
        # qb = self.get_b_force(ub)    # Básico: ley del material (kb·ub)
        pl = self.get_l_force(qb)    # Básico -> Local   (Tblᵀ)
        fg = self.get_g_force(pl)    # Local  -> Global  (Tlgᵀ)
        # return fg.ravel()
        return fg

    def plot(self, ax):
        x = [self.node_i.coord[0], self.node_j.coord[0]]
        y = [self.node_i.coord[1], self.node_j.coord[1]]
        ax.plot(x, y, 'k-')

class structure:
    def __init__(self, node_list=[], elemento = None):
        self.elemento = elemento
        self.node_list = node_list
    
    def get_Tga(self, elemento=None):
        '''
        De Global a All (de global a toda la estructura)

        El objetivo de esta transformación es vincular los grados de libertad (GDL)
        del elemento con los GDL de la estructura. La matriz de transformación T_ga
        tiene tamaño (número de GDL del elemento) × (número de GDL de la estructura).
        T_ga se construye igual que las demás matrices de transformación: se iguala
        a uno un GDL de la configuración All por vez.

        En la estructura de la Figura 3, se iguala a uno el GDL número cuatro. Este
        GDL corresponde al GDL número uno del elemento inferior. Por lo tanto, en
        este caso la cuarta columna de la matriz T_ga tiene un uno en la primera fila.
        '''
        ele = elemento if elemento is not None else self.elemento

        # GDL de la estructura que usa el elemento, en el orden de u_g:
        # 2 gdl/nudo -> [xi, yi, xj, yj]      3 gdl/nudo -> [xi, yi, θi, xj, yj, θj]
        idx_ele = list(ele.node_i.idx) + list(ele.node_j.idx)   # numerados desde 1

        ngdl_ele = len(idx_ele)                                  # 4 o 6
        ngdl_all = sum(node.ngdl for node in self.node_list)     # GDL de la estructura

        Tga = np.zeros((ngdl_ele, ngdl_all))

        # Se iguala a uno un GDL de la configuración All por vez (columna a columna)
        for col in range(ngdl_all):
            gdl_all = col + 1                          # numeración desde 1
            if gdl_all in idx_ele:                     # ¿pertenece al elemento?
                fila = idx_ele.index(gdl_all)          # ¿qué GDL del elemento es?
                Tga[fila, col] = 1
        return Tga
    
    def get_Taf(self, free_nodes=None, free_gdl=None):
        '''
        De All a Final (de toda la estructura a la configuración final)

        Las condiciones de borde fijas se introducen mediante la matriz de
        transformación T_af. Su tamaño es (número de GDL de la configuración All)
        × (número de GDL de la configuración Final). Se iguala a uno cada GDL de la
        configuración Final, de uno en uno.

        En la estructura de la Figura 3, igualar a uno el primer GDL de la
        configuración Final implica que el cuarto GDL de la configuración All vale
        uno. Por lo tanto, la primera columna de T_af tiene un uno en la cuarta fila.

        Al pre- y post-multiplicar K_a por T_af se eliminan las filas y columnas de
        los GDL fijos:  K_f = T_af^T K_a T_af

        free_nodes : lista de nudos libres (todos sus GDL son libres)
        free_gdl   : lista de GDL libres de All, numerados desde 1 (para apoyos
                     parciales, p. ej. un rodillo). Se suma a free_nodes.
        '''
        # GDL libres de la configuración All (numerados desde 1), en orden
        gdl_final = []
        for node in (free_nodes or []):
            gdl_final += list(node.idx)
        gdl_final += list(free_gdl or [])
        gdl_final = sorted(set(gdl_final))

        ngdl_all = sum(node.ngdl for node in self.node_list)   # filas
        ngdl_final = len(gdl_final)                            # columnas

        Taf = np.zeros((ngdl_all, ngdl_final))

        # Se iguala a uno un GDL de la configuración Final por vez (columna a columna)
        for col in range(ngdl_final):
            fila = gdl_final[col] - 1          # GDL de All que se activa (base 0)
            Taf[fila, col] = 1
        return Taf

    
    def get_a_forces(self, global_force):
        global_force = np.array(global_force)
        Tga = self.get_Tga()
        all_force = Tga.T @ global_force
        return all_force
    
    def get_f_forces(self, all_force, free_nodes = []):
        all_force = np.array(all_force)
        Taf = self.get_Taf(free_nodes = free_nodes)
        final_force = Taf.T @ all_force
        return final_force

    def plot(self, ax):
        for node in self.node_list:
            node.plot(ax)
        for ele in self.ele_list:
            ele.plot(ax)
